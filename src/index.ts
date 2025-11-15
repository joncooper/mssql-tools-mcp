#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { execFile } from "child_process";
import { promisify } from "util";
import * as fs from "fs/promises";
import * as path from "path";

const execFileAsync = promisify(execFile);

// Tool definitions
const TOOLS: Tool[] = [
  {
    name: "sqlcmd_execute_query",
    description: "Execute a SQL query using sqlcmd and return the results. Supports SELECT, INSERT, UPDATE, DELETE, and other SQL statements.",
    inputSchema: {
      type: "object",
      properties: {
        server: {
          type: "string",
          description: "SQL Server instance (e.g., 'localhost' or 'server,port')",
        },
        database: {
          type: "string",
          description: "Database name (optional)",
        },
        username: {
          type: "string",
          description: "SQL Server username (optional, uses Windows auth if not provided)",
        },
        password: {
          type: "string",
          description: "SQL Server password (optional)",
        },
        query: {
          type: "string",
          description: "SQL query to execute",
        },
        timeout: {
          type: "number",
          description: "Query timeout in seconds (default: 30)",
        },
      },
      required: ["server", "query"],
    },
  },
  {
    name: "sqlcmd_list_databases",
    description: "List all databases on a SQL Server instance using sqlcmd",
    inputSchema: {
      type: "object",
      properties: {
        server: {
          type: "string",
          description: "SQL Server instance (e.g., 'localhost' or 'server,port')",
        },
        username: {
          type: "string",
          description: "SQL Server username (optional)",
        },
        password: {
          type: "string",
          description: "SQL Server password (optional)",
        },
      },
      required: ["server"],
    },
  },
  {
    name: "sqlcmd_list_tables",
    description: "List all tables in a specific database using sqlcmd",
    inputSchema: {
      type: "object",
      properties: {
        server: {
          type: "string",
          description: "SQL Server instance (e.g., 'localhost' or 'server,port')",
        },
        database: {
          type: "string",
          description: "Database name",
        },
        username: {
          type: "string",
          description: "SQL Server username (optional)",
        },
        password: {
          type: "string",
          description: "SQL Server password (optional)",
        },
      },
      required: ["server", "database"],
    },
  },
  {
    name: "sqlcmd_get_server_info",
    description: "Get SQL Server version and instance information using sqlcmd",
    inputSchema: {
      type: "object",
      properties: {
        server: {
          type: "string",
          description: "SQL Server instance (e.g., 'localhost' or 'server,port')",
        },
        username: {
          type: "string",
          description: "SQL Server username (optional)",
        },
        password: {
          type: "string",
          description: "SQL Server password (optional)",
        },
      },
      required: ["server"],
    },
  },
  {
    name: "bcp_export",
    description: "Export data from a SQL Server table to a file using bcp (bulk copy program)",
    inputSchema: {
      type: "object",
      properties: {
        server: {
          type: "string",
          description: "SQL Server instance (e.g., 'localhost' or 'server,port')",
        },
        database: {
          type: "string",
          description: "Database name",
        },
        table: {
          type: "string",
          description: "Table name or SQL query (use 'queryout' format)",
        },
        output_file: {
          type: "string",
          description: "Output file path",
        },
        username: {
          type: "string",
          description: "SQL Server username (optional)",
        },
        password: {
          type: "string",
          description: "SQL Server password (optional)",
        },
        format: {
          type: "string",
          enum: ["native", "character", "wide", "unicode"],
          description: "Export format (default: character)",
        },
        field_terminator: {
          type: "string",
          description: "Field terminator for character format (default: tab)",
        },
        row_terminator: {
          type: "string",
          description: "Row terminator for character format (default: newline)",
        },
      },
      required: ["server", "database", "table", "output_file"],
    },
  },
  {
    name: "bcp_import",
    description: "Import data from a file to a SQL Server table using bcp (bulk copy program)",
    inputSchema: {
      type: "object",
      properties: {
        server: {
          type: "string",
          description: "SQL Server instance (e.g., 'localhost' or 'server,port')",
        },
        database: {
          type: "string",
          description: "Database name",
        },
        table: {
          type: "string",
          description: "Target table name",
        },
        input_file: {
          type: "string",
          description: "Input file path",
        },
        username: {
          type: "string",
          description: "SQL Server username (optional)",
        },
        password: {
          type: "string",
          description: "SQL Server password (optional)",
        },
        format: {
          type: "string",
          enum: ["native", "character", "wide", "unicode"],
          description: "Import format (default: character)",
        },
        field_terminator: {
          type: "string",
          description: "Field terminator for character format (default: tab)",
        },
        row_terminator: {
          type: "string",
          description: "Row terminator for character format (default: newline)",
        },
        batch_size: {
          type: "number",
          description: "Number of rows per batch",
        },
      },
      required: ["server", "database", "table", "input_file"],
    },
  },
  {
    name: "bcp_export_query",
    description: "Export data from a SQL query to a file using bcp",
    inputSchema: {
      type: "object",
      properties: {
        server: {
          type: "string",
          description: "SQL Server instance (e.g., 'localhost' or 'server,port')",
        },
        database: {
          type: "string",
          description: "Database name",
        },
        query: {
          type: "string",
          description: "SQL query to export",
        },
        output_file: {
          type: "string",
          description: "Output file path",
        },
        username: {
          type: "string",
          description: "SQL Server username (optional)",
        },
        password: {
          type: "string",
          description: "SQL Server password (optional)",
        },
        field_terminator: {
          type: "string",
          description: "Field terminator (default: tab)",
        },
        row_terminator: {
          type: "string",
          description: "Row terminator (default: newline)",
        },
      },
      required: ["server", "database", "query", "output_file"],
    },
  },
];

// Helper function to build sqlcmd arguments
function buildSqlcmdArgs(params: {
  server: string;
  database?: string;
  username?: string;
  password?: string;
  query?: string;
  timeout?: number;
}): string[] {
  const args: string[] = [];

  // Server
  args.push("-S", params.server);

  // Authentication
  if (params.username && params.password) {
    args.push("-U", params.username);
    args.push("-P", params.password);
  } else if (params.username) {
    args.push("-U", params.username);
  } else {
    // Use trusted connection (Windows auth or default)
    args.push("-E");
  }

  // Database
  if (params.database) {
    args.push("-d", params.database);
  }

  // Query
  if (params.query) {
    args.push("-Q", params.query);
  }

  // Timeout
  if (params.timeout) {
    args.push("-t", params.timeout.toString());
  }

  // Additional flags for better output
  args.push("-h", "-1"); // No headers
  args.push("-s", "|"); // Column separator
  args.push("-W"); // Remove trailing spaces

  return args;
}

// Helper function to build bcp arguments
function buildBcpArgs(params: {
  database: string;
  table: string;
  file: string;
  server: string;
  username?: string;
  password?: string;
  direction: "in" | "out" | "queryout";
  format?: string;
  field_terminator?: string;
  row_terminator?: string;
  batch_size?: number;
}): string[] {
  const args: string[] = [];

  // Table or query
  if (params.direction === "queryout") {
    args.push(params.table);
  } else {
    args.push(`${params.database}.${params.table}`);
  }

  // Direction
  args.push(params.direction);

  // File
  args.push(params.file);

  // Server
  args.push("-S", params.server);

  // Authentication
  if (params.username && params.password) {
    args.push("-U", params.username);
    args.push("-P", params.password);
  } else if (params.username) {
    args.push("-U", params.username);
  } else {
    args.push("-T"); // Trusted connection
  }

  // Format
  if (params.format === "native") {
    args.push("-n");
  } else if (params.format === "wide") {
    args.push("-w");
  } else if (params.format === "unicode") {
    args.push("-N");
  } else {
    // Character format (default)
    args.push("-c");
  }

  // Field terminator
  if (params.field_terminator) {
    args.push("-t", params.field_terminator);
  }

  // Row terminator
  if (params.row_terminator) {
    args.push("-r", params.row_terminator);
  }

  // Batch size
  if (params.batch_size) {
    args.push("-b", params.batch_size.toString());
  }

  return args;
}

// Helper function to find the command path
async function findCommand(command: string): Promise<string> {
  // Try common locations
  const possiblePaths = [
    `/opt/mssql-tools/bin/${command}`,
    `/opt/mssql-tools18/bin/${command}`,
    `/usr/local/opt/mssql-tools/bin/${command}`,
    `/usr/bin/${command}`,
    `/usr/local/bin/${command}`,
  ];

  for (const cmdPath of possiblePaths) {
    try {
      await fs.access(cmdPath);
      return cmdPath;
    } catch {
      // Continue to next path
    }
  }

  // If not found in common locations, assume it's in PATH
  return command;
}

// Main server implementation
const server = new Server(
  {
    name: "mssql-tools-mcp",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// List tools handler
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: TOOLS,
  };
});

// Call tool handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (!args) {
    throw new Error("No arguments provided");
  }

  try {
    switch (name) {
      case "sqlcmd_execute_query": {
        const sqlcmdPath = await findCommand("sqlcmd");
        const cmdArgs = buildSqlcmdArgs({
          server: args.server as string,
          database: args.database as string | undefined,
          username: args.username as string | undefined,
          password: args.password as string | undefined,
          query: args.query as string,
          timeout: args.timeout as number | undefined,
        });

        const { stdout, stderr } = await execFileAsync(sqlcmdPath, cmdArgs);

        if (stderr && !stdout) {
          throw new Error(stderr);
        }

        return {
          content: [
            {
              type: "text",
              text: stdout || "Query executed successfully (no output)",
            },
          ],
        };
      }

      case "sqlcmd_list_databases": {
        const sqlcmdPath = await findCommand("sqlcmd");
        const query = "SELECT name FROM sys.databases ORDER BY name";
        const cmdArgs = buildSqlcmdArgs({
          server: args.server as string,
          username: args.username as string | undefined,
          password: args.password as string | undefined,
          query,
        });

        const { stdout, stderr } = await execFileAsync(sqlcmdPath, cmdArgs);

        if (stderr && !stdout) {
          throw new Error(stderr);
        }

        return {
          content: [
            {
              type: "text",
              text: stdout || "No databases found",
            },
          ],
        };
      }

      case "sqlcmd_list_tables": {
        const sqlcmdPath = await findCommand("sqlcmd");
        const query = `SELECT TABLE_SCHEMA + '.' + TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_SCHEMA, TABLE_NAME`;
        const cmdArgs = buildSqlcmdArgs({
          server: args.server as string,
          database: args.database as string,
          username: args.username as string | undefined,
          password: args.password as string | undefined,
          query,
        });

        const { stdout, stderr } = await execFileAsync(sqlcmdPath, cmdArgs);

        if (stderr && !stdout) {
          throw new Error(stderr);
        }

        return {
          content: [
            {
              type: "text",
              text: stdout || "No tables found",
            },
          ],
        };
      }

      case "sqlcmd_get_server_info": {
        const sqlcmdPath = await findCommand("sqlcmd");
        const query = "SELECT @@VERSION AS Version, @@SERVERNAME AS ServerName, SERVERPROPERTY('Edition') AS Edition";
        const cmdArgs = buildSqlcmdArgs({
          server: args.server as string,
          username: args.username as string | undefined,
          password: args.password as string | undefined,
          query,
        });

        const { stdout, stderr } = await execFileAsync(sqlcmdPath, cmdArgs);

        if (stderr && !stdout) {
          throw new Error(stderr);
        }

        return {
          content: [
            {
              type: "text",
              text: stdout || "No server information available",
            },
          ],
        };
      }

      case "bcp_export": {
        const bcpPath = await findCommand("bcp");
        const cmdArgs = buildBcpArgs({
          database: args.database as string,
          table: args.table as string,
          file: args.output_file as string,
          server: args.server as string,
          username: args.username as string | undefined,
          password: args.password as string | undefined,
          direction: "out",
          format: args.format as string | undefined,
          field_terminator: args.field_terminator as string | undefined,
          row_terminator: args.row_terminator as string | undefined,
        });

        const { stdout, stderr } = await execFileAsync(bcpPath, cmdArgs);

        return {
          content: [
            {
              type: "text",
              text: `Export completed successfully.\n\nOutput:\n${stdout}\n${stderr || ""}`,
            },
          ],
        };
      }

      case "bcp_import": {
        const bcpPath = await findCommand("bcp");
        const cmdArgs = buildBcpArgs({
          database: args.database as string,
          table: args.table as string,
          file: args.input_file as string,
          server: args.server as string,
          username: args.username as string | undefined,
          password: args.password as string | undefined,
          direction: "in",
          format: args.format as string | undefined,
          field_terminator: args.field_terminator as string | undefined,
          row_terminator: args.row_terminator as string | undefined,
          batch_size: args.batch_size as number | undefined,
        });

        const { stdout, stderr } = await execFileAsync(bcpPath, cmdArgs);

        return {
          content: [
            {
              type: "text",
              text: `Import completed successfully.\n\nOutput:\n${stdout}\n${stderr || ""}`,
            },
          ],
        };
      }

      case "bcp_export_query": {
        const bcpPath = await findCommand("bcp");
        const cmdArgs = buildBcpArgs({
          database: args.database as string,
          table: args.query as string,
          file: args.output_file as string,
          server: args.server as string,
          username: args.username as string | undefined,
          password: args.password as string | undefined,
          direction: "queryout",
          field_terminator: args.field_terminator as string | undefined,
          row_terminator: args.row_terminator as string | undefined,
        });

        const { stdout, stderr } = await execFileAsync(bcpPath, cmdArgs);

        return {
          content: [
            {
              type: "text",
              text: `Export completed successfully.\n\nOutput:\n${stdout}\n${stderr || ""}`,
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [
        {
          type: "text",
          text: `Error: ${errorMessage}`,
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MSSQL Tools MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});
