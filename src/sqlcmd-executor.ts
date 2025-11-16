/**
 * SQL Command execution using sqlcmd
 */

import { execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import { ServerConfig, QueryOptions, QueryResult } from './types.js';
import { logger } from './logger.js';
import { parseCommandError, CommandNotFoundError } from './errors.js';
import { OutputParser } from './output-parser.js';
import { configManager } from './config.js';

const execFileAsync = promisify(execFile);

export class SqlcmdExecutor {
  private sqlcmdPath: string | null = null;

  /**
   * Find and cache sqlcmd command path
   */
  async findSqlcmd(): Promise<string> {
    if (this.sqlcmdPath) {
      return this.sqlcmdPath;
    }

    const configPath = configManager.getSqlcmdPath();

    // If config specifies a path, try it first
    if (configPath !== 'sqlcmd') {
      try {
        await fs.access(configPath);
        this.sqlcmdPath = configPath;
        logger.info('Found sqlcmd at configured path', { path: configPath });
        return this.sqlcmdPath;
      } catch {
        logger.warn('Configured sqlcmd path not found', { path: configPath });
      }
    }

    // Try common locations
    const possiblePaths = [
      '/opt/mssql-tools18/bin/sqlcmd',
      '/opt/mssql-tools/bin/sqlcmd',
      '/usr/local/opt/mssql-tools/bin/sqlcmd',
      '/usr/local/opt/mssql-tools18/bin/sqlcmd',
      '/usr/bin/sqlcmd',
      '/usr/local/bin/sqlcmd',
    ];

    for (const path of possiblePaths) {
      try {
        await fs.access(path);
        this.sqlcmdPath = path;
        logger.info('Found sqlcmd', { path });
        return this.sqlcmdPath;
      } catch {
        // Continue to next path
      }
    }

    // Assume it's in PATH
    this.sqlcmdPath = 'sqlcmd';
    logger.info('Using sqlcmd from PATH');
    return this.sqlcmdPath;
  }

  /**
   * Build sqlcmd command arguments
   */
  private buildArgs(config: ServerConfig, options: {
    query?: string;
    inputFile?: string;
    outputFile?: string;
    timeout?: number;
    outputFormat?: 'json' | 'text';
  }): string[] {
    const args: string[] = [];

    // Server
    const serverArg = config.port ? `${config.server},${config.port}` : config.server;
    args.push('-S', serverArg);

    // Authentication
    if (config.username && config.password) {
      args.push('-U', config.username);
      args.push('-P', config.password);
    } else if (config.username) {
      args.push('-U', config.username);
    } else {
      // Trusted connection
      args.push('-E');
    }

    // Database
    if (config.database) {
      args.push('-d', config.database);
    }

    // Trust server certificate (for TLS)
    if (config.trustServerCertificate) {
      args.push('-C');
    }

    // Query or input file
    if (options.query) {
      args.push('-Q', options.query);
    } else if (options.inputFile) {
      args.push('-i', options.inputFile);
    }

    // Output file
    if (options.outputFile) {
      args.push('-o', options.outputFile);
    }

    // Timeout
    if (options.timeout) {
      args.push('-t', options.timeout.toString());
    }

    // Output formatting
    if (options.outputFormat === 'json' || !options.outputFormat) {
      args.push('-h', '-1'); // No headers
      args.push('-s', '|'); // Column separator
      args.push('-W'); // Remove trailing spaces
      args.push('-I'); // Enable quoted identifiers
    }

    return args;
  }

  /**
   * Execute a query and return results
   */
  async executeQuery(
    config: ServerConfig,
    query: string,
    options: QueryOptions = {}
  ): Promise<QueryResult> {
    const startTime = Date.now();
    const sqlcmdPath = await this.findSqlcmd();

    // Add pagination to query if requested
    let finalQuery = query;
    if (options.maxRows || options.offset) {
      finalQuery = this.addPagination(query, options.maxRows, options.offset);
    }

    const args = this.buildArgs(config, {
      query: finalQuery,
      timeout: options.timeout,
      outputFormat: options.outputFormat || 'json',
    });

    logger.debug('Executing sqlcmd query', {
      server: config.server,
      database: config.database,
      queryLength: query.length,
      timeout: options.timeout,
    });

    try {
      const { stdout, stderr } = await execFileAsync(sqlcmdPath, args, {
        maxBuffer: 10 * 1024 * 1024, // 10MB buffer
      });

      if (stderr && !stdout) {
        throw parseCommandError(stderr, 'sqlcmd');
      }

      const executionTime = Date.now() - startTime;

      // Parse output based on format
      if (options.outputFormat === 'text') {
        return {
          columns: [],
          rows: [{ result: stdout }],
          rowCount: 1,
          executionTime,
        };
      } else {
        const result = OutputParser.parseQueryResult(stdout);
        result.executionTime = executionTime;

        logger.debug('Query executed successfully', {
          rowCount: result.rowCount,
          executionTime,
        });

        return result;
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes('ENOENT')) {
        throw new CommandNotFoundError('sqlcmd');
      }
      throw error;
    }
  }

  /**
   * Test connection to SQL Server
   */
  async testConnection(config: ServerConfig): Promise<{ success: boolean; message: string; version?: string }> {
    try {
      const result = await this.executeQuery(config, 'SELECT @@VERSION AS Version');

      if (result.rows.length > 0) {
        return {
          success: true,
          message: 'Connection successful',
          version: result.rows[0].Version as string,
        };
      }

      return {
        success: true,
        message: 'Connection successful',
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Execute multiple queries in batch
   */
  async executeBatch(
    config: ServerConfig,
    queries: string[],
    options: QueryOptions = {}
  ): Promise<QueryResult[]> {
    const results: QueryResult[] = [];

    logger.info('Executing batch queries', { count: queries.length });

    for (let i = 0; i < queries.length; i++) {
      logger.debug(`Executing batch query ${i + 1}/${queries.length}`);

      try {
        const result = await this.executeQuery(config, queries[i], options);
        results.push(result);
      } catch (error) {
        logger.error(`Batch query ${i + 1} failed`, error as Error);
        throw error;
      }
    }

    logger.info('Batch queries completed', { count: results.length });
    return results;
  }

  /**
   * Add pagination to a query
   */
  private addPagination(query: string, maxRows?: number, offset?: number): string {
    // Check if query already has ORDER BY
    const hasOrderBy = /ORDER\s+BY/i.test(query);

    // Remove trailing semicolon if present
    let paginatedQuery = query.trim().replace(/;$/, '');

    // If no ORDER BY and we need OFFSET, we must add one
    // Use (SELECT NULL) as a dummy ORDER BY
    if (!hasOrderBy && offset) {
      paginatedQuery += ' ORDER BY (SELECT NULL)';
    }

    // Add OFFSET if specified
    if (offset) {
      paginatedQuery += ` OFFSET ${offset} ROWS`;
    }

    // Add FETCH if maxRows specified
    if (maxRows) {
      if (offset) {
        paginatedQuery += ` FETCH NEXT ${maxRows} ROWS ONLY`;
      } else {
        // Use TOP if no OFFSET
        paginatedQuery = paginatedQuery.replace(
          /^\s*SELECT/i,
          `SELECT TOP ${maxRows}`
        );
      }
    }

    return paginatedQuery;
  }

  /**
   * Get list of databases
   */
  async listDatabases(config: ServerConfig): Promise<string[]> {
    const result = await this.executeQuery(
      config,
      'SELECT name FROM sys.databases ORDER BY name'
    );
    return result.rows.map(row => row.name as string);
  }

  /**
   * Get list of tables in a database
   */
  async listTables(config: ServerConfig): Promise<Array<{ schema: string; table: string; fullName: string }>> {
    const result = await this.executeQuery(
      config,
      `SELECT TABLE_SCHEMA + '.' + TABLE_NAME AS TableName
       FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_TYPE = 'BASE TABLE'
       ORDER BY TABLE_SCHEMA, TABLE_NAME`
    );

    return result.rows.map(row => {
      const fullName = row.TableName as string;
      const [schema, table] = fullName.split('.');
      return { schema, table, fullName };
    });
  }

  /**
   * Describe table schema
   */
  async describeTable(config: ServerConfig, tableName: string): Promise<QueryResult> {
    const query = `
      SELECT
        c.COLUMN_NAME as ColumnName,
        c.DATA_TYPE as DataType,
        c.CHARACTER_MAXIMUM_LENGTH as MaxLength,
        c.NUMERIC_PRECISION as Precision,
        c.NUMERIC_SCALE as Scale,
        c.IS_NULLABLE as IsNullable,
        CASE WHEN pk.COLUMN_NAME IS NOT NULL THEN 1 ELSE 0 END as IsPrimaryKey,
        CASE WHEN fk.COLUMN_NAME IS NOT NULL THEN 1 ELSE 0 END as IsForeignKey,
        c.COLUMN_DEFAULT as DefaultValue
      FROM INFORMATION_SCHEMA.COLUMNS c
      LEFT JOIN (
        SELECT ku.TABLE_CATALOG, ku.TABLE_SCHEMA, ku.TABLE_NAME, ku.COLUMN_NAME
        FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
        INNER JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE ku
          ON tc.CONSTRAINT_TYPE = 'PRIMARY KEY'
          AND tc.CONSTRAINT_NAME = ku.CONSTRAINT_NAME
      ) pk ON c.TABLE_CATALOG = pk.TABLE_CATALOG
        AND c.TABLE_SCHEMA = pk.TABLE_SCHEMA
        AND c.TABLE_NAME = pk.TABLE_NAME
        AND c.COLUMN_NAME = pk.COLUMN_NAME
      LEFT JOIN (
        SELECT ku.TABLE_CATALOG, ku.TABLE_SCHEMA, ku.TABLE_NAME, ku.COLUMN_NAME
        FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
        INNER JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE ku
          ON tc.CONSTRAINT_TYPE = 'FOREIGN KEY'
          AND tc.CONSTRAINT_NAME = ku.CONSTRAINT_NAME
      ) fk ON c.TABLE_CATALOG = fk.TABLE_CATALOG
        AND c.TABLE_SCHEMA = fk.TABLE_SCHEMA
        AND c.TABLE_NAME = fk.TABLE_NAME
        AND c.COLUMN_NAME = fk.COLUMN_NAME
      WHERE c.TABLE_NAME = '${tableName.replace(/'/g, "''")}'
      ORDER BY c.ORDINAL_POSITION
    `;

    return this.executeQuery(config, query);
  }

  /**
   * List stored procedures
   */
  async listStoredProcedures(config: ServerConfig): Promise<Array<{ schema: string; name: string; fullName: string }>> {
    const result = await this.executeQuery(
      config,
      `SELECT ROUTINE_SCHEMA + '.' + ROUTINE_NAME AS ProcedureName
       FROM INFORMATION_SCHEMA.ROUTINES
       WHERE ROUTINE_TYPE = 'PROCEDURE'
       ORDER BY ROUTINE_SCHEMA, ROUTINE_NAME`
    );

    return result.rows.map(row => {
      const fullName = row.ProcedureName as string;
      const [schema, name] = fullName.split('.');
      return { schema, name, fullName };
    });
  }

  /**
   * List views
   */
  async listViews(config: ServerConfig): Promise<Array<{ schema: string; name: string; fullName: string }>> {
    const result = await this.executeQuery(
      config,
      `SELECT TABLE_SCHEMA + '.' + TABLE_NAME AS ViewName
       FROM INFORMATION_SCHEMA.VIEWS
       ORDER BY TABLE_SCHEMA, TABLE_NAME`
    );

    return result.rows.map(row => {
      const fullName = row.ViewName as string;
      const [schema, name] = fullName.split('.');
      return { schema, name, fullName };
    });
  }
}

export const sqlcmdExecutor = new SqlcmdExecutor();
