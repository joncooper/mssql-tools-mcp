# MSSQL Tools MCP Server

A professional-grade Model Context Protocol (MCP) server that wraps SQL Server Command Line Utilities (`sqlcmd` and `bcp`), enabling LLMs to interact with Microsoft SQL Server databases with enterprise-level features.

## 📚 Documentation

- **[Quick Start Guide](QUICKSTART.md)** - Get up and running in 5 minutes
- **[Installation Guide](INSTALLATION.md)** - Complete setup for all platforms (Claude Desktop, VSCode, Claude Code CLI, GitHub Copilot, Gemini CLI)
- **[Configuration Guide](CONFIGURATION.md)** - Advanced configuration, security, and secret management
- **[API Reference](#-available-tools)** - Full tool documentation (below)

## ✨ Features

### Core Capabilities

- **🔍 Structured Query Execution** - Execute SQL queries with results returned as JSON or formatted text
- **📊 Schema Exploration** - List databases, tables, views, stored procedures with detailed metadata
- **⚡ Connection Pooling** - Intelligent connection reuse for optimal performance
- **🔐 Secure Credential Management** - Environment variables, connection profiles, and secret manager integration
- **📦 Bulk Operations** - High-performance data import/export using BCP
- **📑 Pagination** - Built-in support for paginating large result sets
- **🔄 Batch Queries** - Execute multiple queries in sequence
- **📋 Query Templates** - Pre-built diagnostic queries for common tasks
- **🎯 Format Files** - Generate and use BCP format files for complex data mappings
- **📝 Comprehensive Logging** - Debug mode with detailed execution logs
- **🔌 Connection Testing** - Verify connectivity and credentials before operations

### Architecture Highlights

- **Modular Design** - Clean separation of concerns with dedicated modules for each responsibility
- **Type Safety** - Full TypeScript implementation with comprehensive type definitions
- **Error Handling** - Intelligent error parsing with actionable feedback
- **Resource Management** - MCP resources for discovering available connections
- **Prompt Templates** - MCP prompts for database health checks and diagnostics

## ⚡ Quick Start

**New to this MCP server?** See the **[Quick Start Guide](QUICKSTART.md)** for 5-minute setup!

### Prerequisites

- **Node.js** 18.0.0 or higher
- **SQL Server** instance (local or remote)
- **mssql-tools** (`sqlcmd` and `bcp` commands)
- One of: Claude Desktop, VSCode (Cline), Claude Code CLI, GitHub Copilot, or Gemini CLI

### Installation

```bash
# 1. Install mssql-tools (macOS example - see INSTALLATION.md for other platforms)
brew tap microsoft/mssql-release https://github.com/Microsoft/homebrew-mssql-release
brew install mssql-tools18

# 2. Clone and build
git clone <repository-url>
cd mssql-tools-mcp
npm install
npm run build

# 3. Configure your client (example for Claude Desktop)
# Edit: ~/Library/Application Support/Claude/claude_desktop_config.json
```

**See [INSTALLATION.md](INSTALLATION.md) for detailed platform-specific setup for:**
- Claude Desktop
- VSCode (Cline/Claude Dev extension)
- Claude Code CLI
- GitHub Copilot
- Gemini CLI

### Basic Configuration

Claude Desktop example:

```json
{
  "mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/absolute/path/to/mssql-tools-mcp/dist/index.js"],
      "env": {
        "MSSQL_SERVER": "localhost",
        "MSSQL_USERNAME": "sa",
        "MSSQL_PASSWORD": "YourPassword123",
        "LOG_LEVEL": "info"
      }
    }
  }
}
```

**See [CONFIGURATION.md](CONFIGURATION.md) for:**
- Connection profiles
- Secure credential storage (AWS Secrets Manager, Azure Key Vault, 1Password)
- Environment variables reference
- Connection pool settings

### Testing Your Installation

After configuration, test with these queries in your LLM client:

```
1. "Test the connection to my SQL Server"
2. "List all databases"
3. "Show me tables in the master database"
4. "Run the database health check prompt"
```

**See [INSTALLATION.md](INSTALLATION.md#verification-tests)** for complete testing procedures and troubleshooting.

## 🛠️ Available Tools

### Query Execution

#### `execute_query`
Execute SQL queries with structured JSON results, pagination, and multiple output formats.

**Parameters:**
- `query` (required) - SQL query to execute
- `server`, `database`, `username`, `password` - Connection details (optional if using environment variables or profiles)
- `connectionProfile` - Use a named connection profile
- `maxRows` - Maximum rows to return (pagination)
- `offset` - Row offset for pagination
- `outputFormat` - "json" (default) or "text"
- `timeout` - Query timeout in seconds

**Example:**
```json
{
  "connectionProfile": "production",
  "query": "SELECT TOP 100 * FROM Users WHERE CreatedDate > '2024-01-01'",
  "maxRows": 50,
  "offset": 0,
  "outputFormat": "json"
}
```

#### `execute_batch`
Execute multiple SQL queries in sequence.

**Parameters:**
- `queries` (required) - Array of SQL queries
- Connection parameters (same as execute_query)

**Example:**
```json
{
  "connectionProfile": "dev",
  "queries": [
    "CREATE TABLE TempData (ID INT, Name NVARCHAR(100))",
    "INSERT INTO TempData VALUES (1, 'Test')",
    "SELECT * FROM TempData"
  ]
}
```

### Connection Management

#### `test_connection`
Test connectivity and verify credentials.

**Returns:** Server version and success status

#### `pool_stats`
Get connection pool statistics.

**Returns:** Total, in-use, and idle connection counts

#### `clear_pool`
Clear all pooled connections.

### Schema Exploration

#### `list_databases`
List all databases on the SQL Server instance.

#### `list_tables`
List all tables in a database with schema information.

#### `describe_table`
Get detailed schema information for a table including columns, types, keys, and constraints.

**Parameters:**
- `database` (required)
- `table` (required) - Table name (with or without schema)

**Example:**
```json
{
  "connectionProfile": "production",
  "database": "SalesDB",
  "table": "dbo.Orders"
}
```

#### `list_stored_procedures`
List all stored procedures in a database.

#### `list_views`
List all views in a database.

### Bulk Operations (BCP)

#### `export_table`
Export table data to a file using BCP.

**Parameters:**
- `database`, `table`, `outputFile` (required)
- `format` - "native", "character", "wide", or "unicode"
- `fieldTerminator` - Field delimiter (e.g., ",", "\t")
- `rowTerminator` - Row delimiter
- `formatFile` - Path to BCP format file

**Example:**
```json
{
  "connectionProfile": "production",
  "database": "SalesDB",
  "table": "dbo.Orders",
  "outputFile": "/tmp/orders.csv",
  "format": "character",
  "fieldTerminator": ",",
  "rowTerminator": "\n"
}
```

#### `import_table`
Import data from a file to a table using BCP.

**Additional Parameters:**
- `batchSize` - Rows per batch for commit
- `errorFile` - Path to error log file
- `maxErrors` - Maximum errors before aborting

#### `export_query`
Export results of a SQL query to a file.

#### `generate_format_file`
Generate a BCP format file for a table.

## 📚 MCP Prompts

Pre-built diagnostic query templates:

- `database-health-check` - Check database size, growth, and metrics
- `find-slow-queries` - Identify slow-running queries
- `find-missing-indexes` - Discover performance improvement opportunities
- `table-space-usage` - Analyze table sizes and row counts
- `active-connections` - Show currently active connections
- `index-fragmentation` - Check index fragmentation levels
- `backup-history` - View recent backup history
- `deadlock-analysis` - Analyze recent deadlock events

**Usage in Claude:**
Simply ask: "Run the database health check prompt for my database"

## 🔐 Security Features

### Environment Variables

Store default credentials securely:

```bash
export MSSQL_SERVER="localhost"
export MSSQL_USERNAME="sa"
export MSSQL_PASSWORD="YourSecurePassword"
```

### Connection Profiles

Define named connection profiles via environment variables:

```bash
export MSSQL_PROFILE_PROD_SERVER="prod-db.example.com"
export MSSQL_PROFILE_PROD_DATABASE="MainDB"
export MSSQL_PROFILE_PROD_USERNAME="app_user"
```

Then use: `"connectionProfile": "prod"`

### Secret Manager Integration

Integrate with AWS Secrets Manager, Azure Key Vault, or 1Password CLI. See [CONFIGURATION.md](CONFIGURATION.md) for details.

### Windows Authentication

Use trusted authentication (no password needed):

```json
{
  "server": "localhost",
  "query": "SELECT @@VERSION"
}
```

## 🔍 Logging

Enable debug logging for troubleshooting:

```json
{
  "env": {
    "LOG_LEVEL": "debug"
  }
}
```

Logs appear in Claude Desktop's developer console (Help > Developer Tools).

## 🏗️ Architecture

The server uses a modular, team-lead quality architecture:

```
src/
├── types.ts              # TypeScript type definitions
├── logger.ts             # Logging infrastructure
├── errors.ts             # Custom error classes and error handling
├── config.ts             # Configuration management
├── connection-pool.ts    # Connection pooling system
├── sqlcmd-executor.ts    # SQL command execution
├── bcp-executor.ts       # Bulk copy program execution
├── output-parser.ts      # Query result parsing
├── resources.ts          # MCP resource management
├── prompts.ts            # MCP prompt templates
└── index.ts              # Main server and tool handlers
```

### Key Design Principles

- **Single Responsibility** - Each module has one clear purpose
- **Dependency Injection** - Singleton instances for shared resources
- **Error Transparency** - Detailed error messages with actionable guidance
- **Type Safety** - Comprehensive TypeScript types throughout
- **Testability** - Modular design enables easy testing

## 📖 Examples

### Execute a Simple Query

```json
{
  "tool": "execute_query",
  "arguments": {
    "server": "localhost",
    "database": "AdventureWorks",
    "query": "SELECT TOP 10 * FROM Person.Person"
  }
}
```

### Using Connection Profiles

```json
{
  "tool": "execute_query",
  "arguments": {
    "connectionProfile": "production",
    "query": "SELECT COUNT(*) FROM Users WHERE Active = 1"
  }
}
```

### Export Data to CSV

```json
{
  "tool": "export_table",
  "arguments": {
    "connectionProfile": "production",
    "database": "SalesDB",
    "table": "dbo.Orders",
    "outputFile": "/tmp/orders.csv",
    "format": "character",
    "fieldTerminator": ",",
    "rowTerminator": "\n"
  }
}
```

### Paginated Results

```json
{
  "tool": "execute_query",
  "arguments": {
    "connectionProfile": "production",
    "query": "SELECT * FROM LargeTable ORDER BY ID",
    "maxRows": 100,
    "offset": 0
  }
}
```

### Batch Operations

```json
{
  "tool": "execute_batch",
  "arguments": {
    "connectionProfile": "dev",
    "queries": [
      "BEGIN TRANSACTION",
      "UPDATE Users SET Status = 'Active' WHERE LastLogin > DATEADD(day, -30, GETDATE())",
      "UPDATE Users SET Status = 'Inactive' WHERE LastLogin <= DATEADD(day, -30, GETDATE())",
      "COMMIT TRANSACTION"
    ]
  }
}
```

## 🐛 Troubleshooting

### Command not found

If you get "command not found" errors:

1. Verify installation: `which sqlcmd` or `which bcp`
2. Check PATH includes mssql-tools bin directory
3. Set explicit paths via environment variables:
   ```json
   {
     "env": {
       "SQLCMD_PATH": "/opt/mssql-tools18/bin/sqlcmd",
       "BCP_PATH": "/opt/mssql-tools18/bin/bcp"
     }
   }
   ```

### Connection Issues

- Verify SQL Server is running and accessible
- Check firewall settings allow TCP/IP connections
- Ensure SQL Server authentication is enabled if using SQL auth
- Verify credentials are correct
- Use `test_connection` tool to diagnose

### Permission Errors

- Verify user has required database permissions
- For file operations (bcp), check file system permissions
- Ensure output directories exist

### Stale Connections

- Use `pool_stats` to check connection status
- Use `clear_pool` to reset connections
- Restart Claude Desktop to fully reset

## 🤝 Contributing

Contributions are welcome! The codebase is designed with clean architecture principles and comprehensive type safety.

### Development

```bash
# Watch mode for development
npm run watch

# Build
npm run build

# Check types
npx tsc --noEmit
```

## 📄 License

MIT

## 🙏 Acknowledgments

- Built on the [Model Context Protocol](https://modelcontextprotocol.io/)
- Uses Microsoft SQL Server Command Line Utilities
- Designed with enterprise database operations in mind

## 📞 Support

For issues, questions, or contributions, please visit the GitHub repository.

---

**Version 2.0** - Professional-grade MCP server with connection pooling, structured output, and enterprise features.
