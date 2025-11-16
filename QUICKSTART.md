# Quick Start Guide

Get up and running with MSSQL Tools MCP Server in 5 minutes.

## Prerequisites Checklist

- [ ] SQL Server running and accessible
- [ ] Node.js 18+ installed (`node --version`)
- [ ] mssql-tools installed (`sqlcmd -?`)
- [ ] One of: Claude Desktop, VSCode with Cline, Claude Code CLI, or Gemini CLI

## 5-Minute Setup

### 1. Install mssql-tools (if not already installed)

**macOS:**
```bash
brew tap microsoft/mssql-release https://github.com/Microsoft/homebrew-mssql-release
brew install mssql-tools18
```

**Linux:**
```bash
curl https://packages.microsoft.com/keys/microsoft.asc | sudo apt-key add -
curl https://packages.microsoft.com/config/ubuntu/$(lsb_release -rs)/prod.list | sudo tee /etc/apt/sources.list.d/msprod.list
sudo apt-get update
sudo ACCEPT_EULA=Y apt-get install -y mssql-tools18
export PATH="$PATH:/opt/mssql-tools18/bin"
```

### 2. Clone and Build

```bash
git clone https://github.com/YOUR_USERNAME/mssql-tools-mcp.git
cd mssql-tools-mcp
npm install
npm run build
```

### 3. Configure Your Client

Choose your platform and add configuration:

#### Claude Desktop

Edit `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `~/.config/Claude/claude_desktop_config.json` (Linux):

```json
{
  "mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/FULL/PATH/TO/mssql-tools-mcp/dist/index.js"],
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

**Replace `/FULL/PATH/TO/` with the actual absolute path!**

Then restart Claude Desktop.

#### VSCode (Cline Extension)

1. Install Cline extension from VSCode marketplace
2. Add to VSCode `settings.json`:

```json
{
  "cline.mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/FULL/PATH/TO/mssql-tools-mcp/dist/index.js"],
      "env": {
        "MSSQL_SERVER": "localhost",
        "MSSQL_USERNAME": "sa",
        "MSSQL_PASSWORD": "YourPassword123"
      }
    }
  }
}
```

Restart VSCode.

#### Claude Code CLI

1. Install: `npm install -g @anthropic-ai/claude-code`
2. Create `~/.config/claude-code/mcp_config.json`:

```json
{
  "mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/FULL/PATH/TO/mssql-tools-mcp/dist/index.js"],
      "env": {
        "MSSQL_SERVER": "localhost",
        "MSSQL_USERNAME": "sa",
        "MSSQL_PASSWORD": "YourPassword123"
      }
    }
  }
}
```

3. Run: `claude-code`

### 4. Test It Works

Try these queries in your LLM client:

```
1. "What MCP tools are available?"
   → Should list all 16 tools

2. "Test the connection to my SQL Server"
   → Should return server version

3. "List all databases on my SQL Server"
   → Should return list of databases

4. "Show me tables in the master database"
   → Should return tables with schema info

5. "Run the database health check prompt"
   → Should execute diagnostic query
```

## First Queries to Try

### Basic Queries

```
"Show me all databases"
"List tables in the AdventureWorks database"
"Describe the Users table structure"
"Show me the top 10 rows from sys.databases"
```

### Schema Exploration

```
"What stored procedures are in the Sales database?"
"Show me all views in the master database"
"Describe the columns in the Orders table including their types and keys"
```

### Data Export

```
"Export the Customers table to /tmp/customers.csv as comma-separated values"
"Export the result of 'SELECT * FROM Products WHERE Price > 100' to /tmp/expensive.csv"
```

### Diagnostics

```
"Run the database health check prompt"
"Find slow-running queries on my server"
"Show me missing indexes that could improve performance"
"Check index fragmentation in the Sales database"
```

### Connection Management

```
"Show me connection pool statistics"
"How many active connections are there?"
"Clear the connection pool"
```

## Common Issues & Quick Fixes

### "Command not found: sqlcmd"

```bash
# Check if installed
which sqlcmd

# If not found, add to PATH
export PATH="$PATH:/opt/mssql-tools18/bin"

# Or set explicit path in config:
"SQLCMD_PATH": "/opt/mssql-tools18/bin/sqlcmd"
```

### "Connection failed"

```bash
# Test direct connection
sqlcmd -S localhost -U sa -P 'YourPassword123' -Q "SELECT @@VERSION"

# If this fails, fix SQL Server connection first
# Then retry MCP server
```

### "Server not responding in client"

1. Restart your client (Claude Desktop, VSCode, etc.)
2. Check path is absolute, not relative
3. Verify build succeeded: `ls -la dist/index.js`
4. Test server manually: `node dist/index.js` (should show startup logs)

### "Permission denied"

```bash
chmod +x dist/index.js
```

## Security Best Practices

### Don't Store Passwords in Config

Instead, use connection profiles:

```json
{
  "env": {
    "MSSQL_PROFILE_LOCAL_SERVER": "localhost",
    "MSSQL_PROFILE_LOCAL_DATABASE": "master",
    "MSSQL_PROFILE_LOCAL_USERNAME": "sa",
    "MSSQL_PROFILE_LOCAL_PASSWORD": "YourPassword123"
  }
}
```

Then use in queries:
```
"Using the local connection profile, list databases"
```

### Use Windows Authentication (if available)

```json
{
  "env": {
    "MSSQL_SERVER": "localhost"
    // No username/password needed
  }
}
```

### Use Secret Managers for Production

See [CONFIGURATION.md](CONFIGURATION.md) for AWS Secrets Manager, Azure Key Vault, and 1Password integration examples.

## Next Steps

- **Full Documentation**: [README.md](README.md)
- **Advanced Configuration**: [CONFIGURATION.md](CONFIGURATION.md)
- **Platform-Specific Setup**: [INSTALLATION.md](INSTALLATION.md)

## Example Workflows

### Database Migration

```
1. "Show me all tables in the SourceDB database"
2. "Describe the structure of the Users table in SourceDB"
3. "Export the Users table from SourceDB to /tmp/users.dat"
4. "Import /tmp/users.dat into TargetDB.dbo.Users"
```

### Performance Tuning

```
1. "Run the database health check prompt for ProductionDB"
2. "Find missing indexes in the ProductionDB database"
3. "Show me slow queries over the past week"
4. "Check index fragmentation in ProductionDB with threshold 15"
```

### Schema Documentation

```
1. "List all tables in the SalesDB database"
2. "For each table, describe its structure"
3. "Show me all stored procedures in SalesDB"
4. "List all views and their definitions"
```

## Getting Help

- **View Logs**:
  - Claude Desktop: Help > Developer Tools > Console
  - VSCode: Output panel
  - CLI: stderr output

- **Enable Debug Mode**:
  ```json
  "LOG_LEVEL": "debug"
  ```

- **Test Tools**:
  ```bash
  # MCP Inspector for interactive testing
  npx @modelcontextprotocol/inspector node dist/index.js
  ```

---

🎉 **You're ready!** Start asking your LLM to interact with SQL Server using natural language.
