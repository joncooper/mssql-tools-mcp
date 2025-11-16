#!/usr/bin/env node

/**
 * MSSQL Tools MCP Server
 * Professional-grade MCP server for SQL Server Command Line Utilities
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
  Tool,
} from '@modelcontextprotocol/sdk/types.js';

// Import modules
import { logger } from './logger.js';
import { configManager } from './config.js';
import { connectionPool } from './connection-pool.js';
import { sqlcmdExecutor } from './sqlcmd-executor.js';
import { bcpExecutor } from './bcp-executor.js';
import { resourceManager } from './resources.js';
import { PROMPTS, getPromptQuery } from './prompts.js';
import { formatErrorResponse } from './errors.js';
import { OutputParser } from './output-parser.js';
import { ServerConfig, QueryOptions, BcpOptions } from './types.js';

// Tool definitions
const TOOLS: Tool[] = [
  // Core query execution
  {
    name: 'execute_query',
    description: 'Execute a SQL query and return structured JSON results. Supports SELECT, INSERT, UPDATE, DELETE, and all SQL statements. Results are automatically paginated and can be formatted as JSON or text.',
    inputSchema: {
      type: 'object',
      properties: {
        server: {
          type: 'string',
          description: 'SQL Server instance (e.g., "localhost" or "server,port"). Can be omitted if using environment variables or connection profile.',
        },
        database: {
          type: 'string',
          description: 'Database name (optional, uses default if not specified)',
        },
        username: {
          type: 'string',
          description: 'SQL Server username (optional, uses environment variable or Windows auth)',
        },
        password: {
          type: 'string',
          description: 'SQL Server password (optional, uses environment variable)',
        },
        query: {
          type: 'string',
          description: 'SQL query to execute',
        },
        timeout: {
          type: 'number',
          description: 'Query timeout in seconds (default: 30)',
        },
        maxRows: {
          type: 'number',
          description: 'Maximum rows to return (for pagination)',
        },
        offset: {
          type: 'number',
          description: 'Row offset for pagination (use with maxRows)',
        },
        outputFormat: {
          type: 'string',
          enum: ['json', 'text'],
          description: 'Output format - "json" (default, structured data) or "text" (formatted table)',
        },
        connectionProfile: {
          type: 'string',
          description: 'Use a named connection profile instead of providing connection details',
        },
      },
      required: ['query'],
    },
  },

  // Batch queries
  {
    name: 'execute_batch',
    description: 'Execute multiple SQL queries in sequence. All queries share the same connection context.',
    inputSchema: {
      type: 'object',
      properties: {
        server: { type: 'string', description: 'SQL Server instance' },
        database: { type: 'string', description: 'Database name' },
        username: { type: 'string', description: 'SQL Server username (optional)' },
        password: { type: 'string', description: 'SQL Server password (optional)' },
        queries: {
          type: 'array',
          items: { type: 'string' },
          description: 'Array of SQL queries to execute in sequence',
        },
        timeout: { type: 'number', description: 'Timeout per query in seconds' },
        connectionProfile: { type: 'string', description: 'Use a named connection profile' },
      },
      required: ['queries'],
    },
  },

  // Connection testing
  {
    name: 'test_connection',
    description: 'Test connection to SQL Server and verify credentials. Returns server version if successful.',
    inputSchema: {
      type: 'object',
      properties: {
        server: { type: 'string', description: 'SQL Server instance' },
        database: { type: 'string', description: 'Database name (optional)' },
        username: { type: 'string', description: 'SQL Server username (optional)' },
        password: { type: 'string', description: 'SQL Server password (optional)' },
        connectionProfile: { type: 'string', description: 'Use a named connection profile' },
      },
    },
  },

  // Schema exploration
  {
    name: 'list_databases',
    description: 'List all databases on the SQL Server instance',
    inputSchema: {
      type: 'object',
      properties: {
        server: { type: 'string', description: 'SQL Server instance' },
        username: { type: 'string', description: 'SQL Server username (optional)' },
        password: { type: 'string', description: 'SQL Server password (optional)' },
        connectionProfile: { type: 'string', description: 'Use a named connection profile' },
      },
    },
  },

  {
    name: 'list_tables',
    description: 'List all tables in a database with schema information',
    inputSchema: {
      type: 'object',
      properties: {
        server: { type: 'string', description: 'SQL Server instance' },
        database: { type: 'string', description: 'Database name' },
        username: { type: 'string', description: 'SQL Server username (optional)' },
        password: { type: 'string', description: 'SQL Server password (optional)' },
        connectionProfile: { type: 'string', description: 'Use a named connection profile' },
      },
      required: ['database'],
    },
  },

  {
    name: 'describe_table',
    description: 'Get detailed schema information for a table including columns, types, keys, and constraints',
    inputSchema: {
      type: 'object',
      properties: {
        server: { type: 'string', description: 'SQL Server instance' },
        database: { type: 'string', description: 'Database name' },
        table: { type: 'string', description: 'Table name (with or without schema)' },
        username: { type: 'string', description: 'SQL Server username (optional)' },
        password: { type: 'string', description: 'SQL Server password (optional)' },
        connectionProfile: { type: 'string', description: 'Use a named connection profile' },
      },
      required: ['database', 'table'],
    },
  },

  {
    name: 'list_stored_procedures',
    description: 'List all stored procedures in a database',
    inputSchema: {
      type: 'object',
      properties: {
        server: { type: 'string', description: 'SQL Server instance' },
        database: { type: 'string', description: 'Database name' },
        username: { type: 'string', description: 'SQL Server username (optional)' },
        password: { type: 'string', description: 'SQL Server password (optional)' },
        connectionProfile: { type: 'string', description: 'Use a named connection profile' },
      },
      required: ['database'],
    },
  },

  {
    name: 'list_views',
    description: 'List all views in a database',
    inputSchema: {
      type: 'object',
      properties: {
        server: { type: 'string', description: 'SQL Server instance' },
        database: { type: 'string', description: 'Database name' },
        username: { type: 'string', description: 'SQL Server username (optional)' },
        password: { type: 'string', description: 'SQL Server password (optional)' },
        connectionProfile: { type: 'string', description: 'Use a named connection profile' },
      },
      required: ['database'],
    },
  },

  // BCP tools
  {
    name: 'export_table',
    description: 'Export table data to a file using BCP (bulk copy program). Supports multiple formats and delimiters.',
    inputSchema: {
      type: 'object',
      properties: {
        server: { type: 'string', description: 'SQL Server instance' },
        database: { type: 'string', description: 'Database name' },
        table: { type: 'string', description: 'Table name (with or without schema)' },
        outputFile: { type: 'string', description: 'Output file path' },
        username: { type: 'string', description: 'SQL Server username (optional)' },
        password: { type: 'string', description: 'SQL Server password (optional)' },
        format: {
          type: 'string',
          enum: ['native', 'character', 'wide', 'unicode'],
          description: 'Export format (default: character)',
        },
        fieldTerminator: { type: 'string', description: 'Field delimiter (default: tab)' },
        rowTerminator: { type: 'string', description: 'Row delimiter (default: newline)' },
        formatFile: { type: 'string', description: 'Path to BCP format file (optional)' },
        connectionProfile: { type: 'string', description: 'Use a named connection profile' },
      },
      required: ['database', 'table', 'outputFile'],
    },
  },

  {
    name: 'import_table',
    description: 'Import data from a file to a table using BCP. File must match table schema.',
    inputSchema: {
      type: 'object',
      properties: {
        server: { type: 'string', description: 'SQL Server instance' },
        database: { type: 'string', description: 'Database name' },
        table: { type: 'string', description: 'Table name (with or without schema)' },
        inputFile: { type: 'string', description: 'Input file path' },
        username: { type: 'string', description: 'SQL Server username (optional)' },
        password: { type: 'string', description: 'SQL Server password (optional)' },
        format: {
          type: 'string',
          enum: ['native', 'character', 'wide', 'unicode'],
          description: 'Import format (default: character)',
        },
        fieldTerminator: { type: 'string', description: 'Field delimiter (default: tab)' },
        rowTerminator: { type: 'string', description: 'Row delimiter (default: newline)' },
        batchSize: { type: 'number', description: 'Rows per batch for commit' },
        formatFile: { type: 'string', description: 'Path to BCP format file (optional)' },
        errorFile: { type: 'string', description: 'Path to error log file (optional)' },
        maxErrors: { type: 'number', description: 'Maximum errors before aborting (default: 10)' },
        connectionProfile: { type: 'string', description: 'Use a named connection profile' },
      },
      required: ['database', 'table', 'inputFile'],
    },
  },

  {
    name: 'export_query',
    description: 'Export results of a SQL query to a file using BCP',
    inputSchema: {
      type: 'object',
      properties: {
        server: { type: 'string', description: 'SQL Server instance' },
        database: { type: 'string', description: 'Database name' },
        query: { type: 'string', description: 'SQL query to export' },
        outputFile: { type: 'string', description: 'Output file path' },
        username: { type: 'string', description: 'SQL Server username (optional)' },
        password: { type: 'string', description: 'SQL Server password (optional)' },
        fieldTerminator: { type: 'string', description: 'Field delimiter (default: tab)' },
        rowTerminator: { type: 'string', description: 'Row delimiter (default: newline)' },
        connectionProfile: { type: 'string', description: 'Use a named connection profile' },
      },
      required: ['database', 'query', 'outputFile'],
    },
  },

  {
    name: 'generate_format_file',
    description: 'Generate a BCP format file for a table. Format files define column mappings for bulk operations.',
    inputSchema: {
      type: 'object',
      properties: {
        server: { type: 'string', description: 'SQL Server instance' },
        database: { type: 'string', description: 'Database name' },
        table: { type: 'string', description: 'Table name' },
        formatFile: { type: 'string', description: 'Output format file path' },
        format: {
          type: 'string',
          enum: ['native', 'character', 'wide', 'unicode'],
          description: 'Format type (default: character)',
        },
        username: { type: 'string', description: 'SQL Server username (optional)' },
        password: { type: 'string', description: 'SQL Server password (optional)' },
        connectionProfile: { type: 'string', description: 'Use a named connection profile' },
      },
      required: ['database', 'table', 'formatFile'],
    },
  },

  // Pool management
  {
    name: 'pool_stats',
    description: 'Get connection pool statistics including active, idle, and total connections',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },

  {
    name: 'clear_pool',
    description: 'Clear all connections from the pool. Use when connections become stale or after configuration changes.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
];

/**
 * Resolve server configuration from args, profile, or environment
 */
function resolveConfig(args: any): ServerConfig {
  // If connection profile is specified, use it
  if (args.connectionProfile) {
    const profile = resourceManager.getProfile(args.connectionProfile);
    if (!profile) {
      throw new Error(`Connection profile not found: ${args.connectionProfile}`);
    }

    // Merge profile with any override args (password can be provided separately for security)
    return configManager.mergeWithEnvironment({
      server: args.server || profile.server,
      database: args.database || profile.database,
      username: args.username || profile.username,
      password: args.password, // Allow password override
      port: args.port || profile.port,
      trustServerCertificate: args.trustServerCertificate ?? profile.trustServerCertificate,
    });
  }

  // Otherwise merge args with environment
  return configManager.mergeWithEnvironment({
    server: args.server,
    database: args.database,
    username: args.username,
    password: args.password,
    port: args.port,
    trustServerCertificate: args.trustServerCertificate,
  });
}

// Initialize server
const server = new Server(
  {
    name: 'mssql-tools-mcp',
    version: '2.0.0',
  },
  {
    capabilities: {
      tools: {},
      resources: {},
      prompts: {},
    },
  }
);

// List tools handler
server.setRequestHandler(ListToolsRequestSchema, async () => {
  logger.debug('Listing tools');
  return { tools: TOOLS };
});

// List resources handler
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  logger.debug('Listing resources');
  return { resources: resourceManager.getResources() };
});

// Read resource handler
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const { uri } = request.params;
  logger.debug('Reading resource', { uri });
  return resourceManager.readResource(uri);
});

// List prompts handler
server.setRequestHandler(ListPromptsRequestSchema, async () => {
  logger.debug('Listing prompts');
  return { prompts: PROMPTS };
});

// Get prompt handler
server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;
  logger.debug('Getting prompt', { name, args });

  const query = getPromptQuery(name, args as Record<string, string>);

  return {
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: `Execute this SQL Server diagnostic query:\n\n${query}`,
        },
      },
    ],
  };
});

// Call tool handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (!args) {
    throw new Error('No arguments provided');
  }

  logger.info('Tool called', { tool: name });

  try {
    switch (name) {
      // Query execution
      case 'execute_query': {
        const config = resolveConfig(args);
        const options: QueryOptions = {
          timeout: args.timeout as number | undefined,
          maxRows: args.maxRows as number | undefined,
          offset: args.offset as number | undefined,
          outputFormat: (args.outputFormat as 'json' | 'text') || 'json',
        };

        const result = await sqlcmdExecutor.executeQuery(
          config,
          args.query as string,
          options
        );

        const output =
          options.outputFormat === 'text'
            ? OutputParser.formatAsText(result)
            : OutputParser.formatAsJson(result);

        return {
          content: [{ type: 'text', text: output }],
        };
      }

      case 'execute_batch': {
        const config = resolveConfig(args);
        const queries = args.queries as string[];
        const options: QueryOptions = {
          timeout: args.timeout as number | undefined,
        };

        const results = await sqlcmdExecutor.executeBatch(config, queries, options);

        const output = JSON.stringify(
          results.map((r, i) => ({
            query: queries[i].substring(0, 100) + '...',
            rowCount: r.rowCount,
            executionTime: r.executionTime,
          })),
          null,
          2
        );

        return {
          content: [
            {
              type: 'text',
              text: `Batch completed: ${results.length} queries executed\n\n${output}`,
            },
          ],
        };
      }

      case 'test_connection': {
        const config = resolveConfig(args);
        const result = await sqlcmdExecutor.testConnection(config);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      // Schema exploration
      case 'list_databases': {
        const config = resolveConfig(args);
        const databases = await sqlcmdExecutor.listDatabases(config);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ databases, count: databases.length }, null, 2),
            },
          ],
        };
      }

      case 'list_tables': {
        const config = resolveConfig(args);
        const tables = await sqlcmdExecutor.listTables(config);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ tables, count: tables.length }, null, 2),
            },
          ],
        };
      }

      case 'describe_table': {
        const config = resolveConfig(args);
        const result = await sqlcmdExecutor.describeTable(config, args.table as string);

        return {
          content: [
            {
              type: 'text',
              text: OutputParser.formatAsJson(result),
            },
          ],
        };
      }

      case 'list_stored_procedures': {
        const config = resolveConfig(args);
        const procedures = await sqlcmdExecutor.listStoredProcedures(config);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ procedures, count: procedures.length }, null, 2),
            },
          ],
        };
      }

      case 'list_views': {
        const config = resolveConfig(args);
        const views = await sqlcmdExecutor.listViews(config);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ views, count: views.length }, null, 2),
            },
          ],
        };
      }

      // BCP operations
      case 'export_table': {
        const config = resolveConfig(args);
        const options: BcpOptions = {
          format: args.format as BcpOptions['format'],
          fieldTerminator: args.fieldTerminator as string | undefined,
          rowTerminator: args.rowTerminator as string | undefined,
          formatFile: args.formatFile as string | undefined,
        };

        const result = await bcpExecutor.exportTable(
          config,
          args.table as string,
          args.outputFile as string,
          options
        );

        return {
          content: [
            {
              type: 'text',
              text: `Export completed: ${result.rowsExported} rows exported to ${args.outputFile}\n\n${result.message}`,
            },
          ],
        };
      }

      case 'import_table': {
        const config = resolveConfig(args);
        const options: BcpOptions = {
          format: args.format as BcpOptions['format'],
          fieldTerminator: args.fieldTerminator as string | undefined,
          rowTerminator: args.rowTerminator as string | undefined,
          batchSize: args.batchSize as number | undefined,
          formatFile: args.formatFile as string | undefined,
          errorFile: args.errorFile as string | undefined,
          maxErrors: args.maxErrors as number | undefined,
        };

        const result = await bcpExecutor.importTable(
          config,
          args.table as string,
          args.inputFile as string,
          options
        );

        return {
          content: [
            {
              type: 'text',
              text: `Import completed: ${result.rowsImported} rows imported from ${args.inputFile}\n\n${result.message}`,
            },
          ],
        };
      }

      case 'export_query': {
        const config = resolveConfig(args);
        const options: BcpOptions = {
          fieldTerminator: args.fieldTerminator as string | undefined,
          rowTerminator: args.rowTerminator as string | undefined,
        };

        const result = await bcpExecutor.exportQuery(
          config,
          args.query as string,
          args.outputFile as string,
          options
        );

        return {
          content: [
            {
              type: 'text',
              text: `Export completed: ${result.rowsExported} rows exported to ${args.outputFile}\n\n${result.message}`,
            },
          ],
        };
      }

      case 'generate_format_file': {
        const config = resolveConfig(args);
        const result = await bcpExecutor.generateFormatFile(
          config,
          args.table as string,
          args.formatFile as string,
          { format: args.format as BcpOptions['format'] }
        );

        return {
          content: [
            {
              type: 'text',
              text: `Format file generated: ${args.formatFile}\n\n${result.message}`,
            },
          ],
        };
      }

      // Pool management
      case 'pool_stats': {
        const stats = connectionPool.getStats();
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(stats, null, 2),
            },
          ],
        };
      }

      case 'clear_pool': {
        connectionPool.clear();
        return {
          content: [
            {
              type: 'text',
              text: 'Connection pool cleared',
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    logger.error('Tool execution failed', error as Error);
    const errorResponse = formatErrorResponse(error as Error);
    return {
      content: [{ type: 'text', text: errorResponse.text }],
      isError: true,
    };
  }
});

// Graceful shutdown
process.on('SIGINT', () => {
  logger.info('Received SIGINT, shutting down');
  connectionPool.shutdown();
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, shutting down');
  connectionPool.shutdown();
  process.exit(0);
});

// Start server
async function main() {
  logger.info('MSSQL Tools MCP Server v2.0 starting...');

  const transport = new StdioServerTransport();
  await server.connect(transport);

  logger.info('MSSQL Tools MCP Server running on stdio');
  logger.info('Connection pool enabled', connectionPool.getStats());

  // Log available connection profiles
  const profiles = resourceManager.listProfiles();
  if (profiles.length > 0) {
    logger.info(`Loaded ${profiles.length} connection profile(s)`, {
      profiles: profiles.map((p) => p.name),
    });
  }
}

main().catch((error) => {
  logger.error('Fatal error in main()', error);
  process.exit(1);
});
