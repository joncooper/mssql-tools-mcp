# MSSQL Tools MCP Server

A Model Context Protocol (MCP) server that wraps the SQL Server Command Line Utilities (`sqlcmd` and `bcp`), enabling LLMs to interact with Microsoft SQL Server databases.

## Features

### sqlcmd Tools

- **Execute Queries**: Run any SQL query (SELECT, INSERT, UPDATE, DELETE, etc.)
- **List Databases**: Get a list of all databases on a server
- **List Tables**: Get all tables in a specific database
- **Get Server Info**: Retrieve SQL Server version and instance information

### bcp Tools

- **Export Table Data**: Bulk export data from tables to files
- **Import Data**: Bulk import data from files to tables
- **Export Query Results**: Export custom query results to files

## Prerequisites

### Install SQL Server Command Line Utilities

#### macOS (via Homebrew)

```bash
# Install mssql-tools
brew tap microsoft/mssql-release https://github.com/Microsoft/homebrew-mssql-release
brew update
brew install mssql-tools18
```

Alternatively, you can install the older version:
```bash
brew install mssql-tools
```

#### Linux (Ubuntu/Debian)

```bash
# Add Microsoft repository
curl https://packages.microsoft.com/keys/microsoft.asc | sudo apt-key add -
curl https://packages.microsoft.com/config/ubuntu/$(lsb_release -rs)/prod.list | sudo tee /etc/apt/sources.list.d/msprod.list

# Install mssql-tools
sudo apt-get update
sudo apt-get install -y mssql-tools18 unixodbc-dev

# Add to PATH (add to ~/.bashrc or ~/.zshrc for persistence)
echo 'export PATH="$PATH:/opt/mssql-tools18/bin"' >> ~/.bashrc
source ~/.bashrc
```

For other Linux distributions, see [Microsoft's official documentation](https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-setup-tools).

## Installation

```bash
# Clone the repository
git clone <repository-url>
cd mssql-tools-mcp

# Install dependencies
npm install

# Build the project
npm run build
```

## Usage

### Configure in Claude Desktop

Add the following to your Claude Desktop configuration file:

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`

**Linux**: `~/.config/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/absolute/path/to/mssql-tools-mcp/dist/index.js"]
    }
  }
}
```

### Available Tools

#### 1. sqlcmd_execute_query

Execute any SQL query on a SQL Server instance.

**Parameters:**
- `server` (required): SQL Server instance (e.g., "localhost" or "server,1433")
- `query` (required): SQL query to execute
- `database` (optional): Database name
- `username` (optional): SQL Server username
- `password` (optional): SQL Server password
- `timeout` (optional): Query timeout in seconds (default: 30)

**Example:**
```typescript
{
  "server": "localhost",
  "database": "AdventureWorks",
  "username": "sa",
  "password": "YourPassword123",
  "query": "SELECT TOP 10 * FROM Person.Person"
}
```

#### 2. sqlcmd_list_databases

List all databases on a SQL Server instance.

**Parameters:**
- `server` (required): SQL Server instance
- `username` (optional): SQL Server username
- `password` (optional): SQL Server password

#### 3. sqlcmd_list_tables

List all tables in a specific database.

**Parameters:**
- `server` (required): SQL Server instance
- `database` (required): Database name
- `username` (optional): SQL Server username
- `password` (optional): SQL Server password

#### 4. sqlcmd_get_server_info

Get SQL Server version and instance information.

**Parameters:**
- `server` (required): SQL Server instance
- `username` (optional): SQL Server username
- `password` (optional): SQL Server password

#### 5. bcp_export

Export data from a table to a file using bulk copy.

**Parameters:**
- `server` (required): SQL Server instance
- `database` (required): Database name
- `table` (required): Table name
- `output_file` (required): Output file path
- `username` (optional): SQL Server username
- `password` (optional): SQL Server password
- `format` (optional): Export format - "native", "character", "wide", or "unicode" (default: "character")
- `field_terminator` (optional): Field delimiter (default: tab)
- `row_terminator` (optional): Row delimiter (default: newline)

**Example:**
```typescript
{
  "server": "localhost",
  "database": "AdventureWorks",
  "table": "Person.Person",
  "output_file": "/tmp/persons.csv",
  "format": "character",
  "field_terminator": ",",
  "row_terminator": "\n"
}
```

#### 6. bcp_import

Import data from a file to a table using bulk copy.

**Parameters:**
- `server` (required): SQL Server instance
- `database` (required): Database name
- `table` (required): Target table name
- `input_file` (required): Input file path
- `username` (optional): SQL Server username
- `password` (optional): SQL Server password
- `format` (optional): Import format - "native", "character", "wide", or "unicode" (default: "character")
- `field_terminator` (optional): Field delimiter (default: tab)
- `row_terminator` (optional): Row delimiter (default: newline)
- `batch_size` (optional): Number of rows per batch

#### 7. bcp_export_query

Export results from a custom SQL query to a file.

**Parameters:**
- `server` (required): SQL Server instance
- `database` (required): Database name
- `query` (required): SQL query to export
- `output_file` (required): Output file path
- `username` (optional): SQL Server username
- `password` (optional): SQL Server password
- `field_terminator` (optional): Field delimiter (default: tab)
- `row_terminator` (optional): Row delimiter (default: newline)

## Authentication

The server supports both SQL Server authentication and Windows/Trusted authentication:

- **SQL Server Authentication**: Provide both `username` and `password`
- **Windows/Trusted Authentication**: Omit both `username` and `password` (or provide only `username` on some systems)

## Security Notes

- Credentials are passed directly to sqlcmd/bcp command-line tools
- For production use, consider using Windows Authentication or Azure AD authentication when possible
- Be cautious about storing credentials in MCP server configurations
- Consider using environment variables or secure credential storage

## Development

```bash
# Watch mode for development
npm run watch

# Build
npm run build
```

## Troubleshooting

### Command not found

If you get "command not found" errors:

1. Verify mssql-tools is installed: `which sqlcmd` or `which bcp`
2. Check the installation paths in the code match your system
3. Ensure the tools are in your PATH

### Connection issues

- Verify the SQL Server instance is running and accessible
- Check firewall settings
- Ensure SQL Server is configured to accept TCP/IP connections
- Verify authentication credentials

### Permission errors

- Ensure you have appropriate database permissions
- For file operations (bcp), verify read/write permissions on the file paths

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
