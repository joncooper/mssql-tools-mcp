/**
 * MCP Prompts for common SQL Server query patterns
 */

import { Prompt } from '@modelcontextprotocol/sdk/types.js';

export const PROMPTS: Prompt[] = [
  {
    name: 'database-health-check',
    description: 'Check database health metrics including size, growth, and performance',
    arguments: [
      {
        name: 'database',
        description: 'Database name (optional, checks all databases if not specified)',
        required: false,
      },
    ],
  },
  {
    name: 'find-slow-queries',
    description: 'Identify slow-running queries from query stats',
    arguments: [
      {
        name: 'top_n',
        description: 'Number of top slow queries to return (default: 10)',
        required: false,
      },
    ],
  },
  {
    name: 'find-missing-indexes',
    description: 'Find missing indexes that could improve query performance',
    arguments: [
      {
        name: 'database',
        description: 'Database name to analyze',
        required: true,
      },
    ],
  },
  {
    name: 'table-space-usage',
    description: 'Analyze table space usage and row counts',
    arguments: [
      {
        name: 'database',
        description: 'Database name to analyze',
        required: true,
      },
    ],
  },
  {
    name: 'active-connections',
    description: 'Show currently active database connections',
    arguments: [],
  },
  {
    name: 'index-fragmentation',
    description: 'Check index fragmentation for tables that may need maintenance',
    arguments: [
      {
        name: 'database',
        description: 'Database name to check',
        required: true,
      },
      {
        name: 'threshold',
        description: 'Fragmentation percentage threshold (default: 10)',
        required: false,
      },
    ],
  },
  {
    name: 'backup-history',
    description: 'Show recent backup history for databases',
    arguments: [
      {
        name: 'days',
        description: 'Number of days to look back (default: 7)',
        required: false,
      },
    ],
  },
  {
    name: 'deadlock-analysis',
    description: 'Analyze recent deadlock events',
    arguments: [],
  },
];

/**
 * Get query template for a prompt
 */
export function getPromptQuery(promptName: string, args: Record<string, string> = {}): string {
  switch (promptName) {
    case 'database-health-check':
      return args.database
        ? `
          -- Database Health Check for ${args.database}
          SELECT
            DB_NAME() AS DatabaseName,
            SUM(size * 8.0 / 1024) AS SizeMB,
            SUM(CASE WHEN type_desc = 'ROWS' THEN size * 8.0 / 1024 ELSE 0 END) AS DataSizeMB,
            SUM(CASE WHEN type_desc = 'LOG' THEN size * 8.0 / 1024 ELSE 0 END) AS LogSizeMB,
            MAX(growth) AS GrowthSetting
          FROM sys.database_files
          UNION ALL
          SELECT
            'Total Tables' AS Metric,
            COUNT(*) AS Value,
            NULL, NULL, NULL
          FROM sys.tables
          UNION ALL
          SELECT
            'Total Indexes' AS Metric,
            COUNT(*) AS Value,
            NULL, NULL, NULL
          FROM sys.indexes
          WHERE type > 0
        `
        : `
          -- Database Health Check - All Databases
          SELECT
            name AS DatabaseName,
            state_desc AS State,
            recovery_model_desc AS RecoveryModel,
            compatibility_level AS CompatLevel,
            user_access_desc AS UserAccess,
            is_read_only AS IsReadOnly,
            create_date AS CreatedDate
          FROM sys.databases
          ORDER BY name
        `;

    case 'find-slow-queries':
      const topN = args.top_n || '10';
      return `
        -- Top ${topN} Slow Queries
        SELECT TOP ${topN}
          qs.execution_count AS ExecutionCount,
          qs.total_elapsed_time / 1000000.0 AS TotalElapsedTimeSec,
          qs.total_elapsed_time / qs.execution_count / 1000000.0 AS AvgElapsedTimeSec,
          qs.total_worker_time / 1000000.0 AS TotalCPUTimeSec,
          qs.total_logical_reads AS TotalLogicalReads,
          SUBSTRING(qt.text, (qs.statement_start_offset/2)+1,
            ((CASE qs.statement_end_offset
              WHEN -1 THEN DATALENGTH(qt.text)
              ELSE qs.statement_end_offset
            END - qs.statement_start_offset)/2) + 1) AS QueryText,
          qs.creation_time AS CreationTime,
          qs.last_execution_time AS LastExecutionTime
        FROM sys.dm_exec_query_stats qs
        CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) qt
        ORDER BY qs.total_elapsed_time DESC
      `;

    case 'find-missing-indexes':
      return `
        -- Missing Indexes Analysis for ${args.database}
        SELECT
          migs.avg_total_user_cost * (migs.avg_user_impact / 100.0) * (migs.user_seeks + migs.user_scans) AS ImprovementMeasure,
          mid.statement AS TableName,
          mid.equality_columns AS EqualityColumns,
          mid.inequality_columns AS InequalityColumns,
          mid.included_columns AS IncludedColumns,
          migs.unique_compiles AS UniqueCompiles,
          migs.user_seeks AS UserSeeks,
          migs.user_scans AS UserScans,
          migs.avg_total_user_cost AS AvgTotalUserCost,
          migs.avg_user_impact AS AvgUserImpact
        FROM sys.dm_db_missing_index_groups mig
        INNER JOIN sys.dm_db_missing_index_group_stats migs ON migs.group_handle = mig.index_group_handle
        INNER JOIN sys.dm_db_missing_index_details mid ON mig.index_handle = mid.index_handle
        WHERE mid.database_id = DB_ID('${args.database}')
        ORDER BY ImprovementMeasure DESC
      `;

    case 'table-space-usage':
      return `
        -- Table Space Usage for ${args.database}
        SELECT
          t.NAME AS TableName,
          s.Name AS SchemaName,
          p.rows AS RowCounts,
          SUM(a.total_pages) * 8 AS TotalSpaceKB,
          SUM(a.used_pages) * 8 AS UsedSpaceKB,
          (SUM(a.total_pages) - SUM(a.used_pages)) * 8 AS UnusedSpaceKB
        FROM sys.tables t
        INNER JOIN sys.indexes i ON t.OBJECT_ID = i.object_id
        INNER JOIN sys.partitions p ON i.object_id = p.OBJECT_ID AND i.index_id = p.index_id
        INNER JOIN sys.allocation_units a ON p.partition_id = a.container_id
        LEFT JOIN sys.schemas s ON t.schema_id = s.schema_id
        WHERE t.NAME NOT LIKE 'dt%'
          AND t.is_ms_shipped = 0
          AND i.OBJECT_ID > 255
        GROUP BY t.Name, s.Name, p.Rows
        ORDER BY TotalSpaceKB DESC
      `;

    case 'active-connections':
      return `
        -- Active Connections
        SELECT
          session_id AS SessionID,
          login_name AS LoginName,
          host_name AS HostName,
          program_name AS ProgramName,
          DB_NAME(database_id) AS DatabaseName,
          status AS Status,
          command AS Command,
          cpu_time AS CPUTime,
          total_elapsed_time AS ElapsedTime,
          reads AS Reads,
          writes AS Writes,
          logical_reads AS LogicalReads,
          last_request_start_time AS LastRequestTime
        FROM sys.dm_exec_sessions
        WHERE is_user_process = 1
        ORDER BY session_id
      `;

    case 'index-fragmentation':
      const threshold = args.threshold || '10';
      return `
        -- Index Fragmentation for ${args.database}
        SELECT
          OBJECT_NAME(ips.object_id) AS TableName,
          i.name AS IndexName,
          ips.index_type_desc AS IndexType,
          ips.avg_fragmentation_in_percent AS FragmentationPercent,
          ips.page_count AS PageCount,
          ips.avg_page_space_used_in_percent AS AvgPageSpaceUsed
        FROM sys.dm_db_index_physical_stats(DB_ID('${args.database}'), NULL, NULL, NULL, 'LIMITED') ips
        INNER JOIN sys.indexes i ON ips.object_id = i.object_id AND ips.index_id = i.index_id
        WHERE ips.avg_fragmentation_in_percent > ${threshold}
          AND ips.page_count > 100
        ORDER BY ips.avg_fragmentation_in_percent DESC
      `;

    case 'backup-history':
      const days = args.days || '7';
      return `
        -- Backup History (Last ${days} days)
        SELECT
          bs.database_name AS DatabaseName,
          bs.backup_start_date AS BackupStartDate,
          bs.backup_finish_date AS BackupFinishDate,
          DATEDIFF(SECOND, bs.backup_start_date, bs.backup_finish_date) AS DurationSeconds,
          bs.backup_size / 1024 / 1024 AS BackupSizeMB,
          bs.compressed_backup_size / 1024 / 1024 AS CompressedSizeMB,
          CASE bs.type
            WHEN 'D' THEN 'Full'
            WHEN 'I' THEN 'Differential'
            WHEN 'L' THEN 'Log'
          END AS BackupType,
          bmf.physical_device_name AS BackupFile
        FROM msdb.dbo.backupset bs
        INNER JOIN msdb.dbo.backupmediafamily bmf ON bs.media_set_id = bmf.media_set_id
        WHERE bs.backup_start_date >= DATEADD(DAY, -${days}, GETDATE())
        ORDER BY bs.database_name, bs.backup_start_date DESC
      `;

    case 'deadlock-analysis':
      return `
        -- Recent Deadlock Events
        SELECT
          xdr.value('@timestamp', 'datetime') AS EventTime,
          DB_NAME(db_id(xdr.value('@dbid', 'int'))) AS DatabaseName,
          xdr.query('.') AS DeadlockGraph
        FROM (
          SELECT CAST(target_data AS XML) AS TargetData
          FROM sys.dm_xe_session_targets st
          INNER JOIN sys.dm_xe_sessions s ON s.address = st.event_session_address
          WHERE name = 'system_health'
        ) AS Data
        CROSS APPLY TargetData.nodes('//RingBufferTarget/event[@name="xml_deadlock_report"]') AS XEventData(xdr)
        ORDER BY EventTime DESC
      `;

    default:
      throw new Error(`Unknown prompt: ${promptName}`);
  }
}
