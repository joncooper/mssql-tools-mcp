# Installation and Testing Guide

Complete guide for installing and testing the MSSQL Tools MCP Server across multiple platforms and tools.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Installation Steps](#installation-steps)
- [Testing the Installation](#testing-the-installation)
- [Platform Setup](#platform-setup)
  - [Claude Desktop](#claude-desktop)
  - [VSCode (Cline/Claude Dev)](#vscode-clineclaude-dev)
  - [Claude Code CLI](#claude-code-cli)
  - [GitHub Copilot](#github-copilot)
  - [Gemini CLI](#gemini-cli)
- [Verification Tests](#verification-tests)
- [Troubleshooting](#troubleshooting)

## Prerequisites

### System Requirements

- **Operating System**: macOS or Linux
- **Node.js**: Version 18.0.0 or higher
- **SQL Server**: Access to a SQL Server instance (local or remote)
- **mssql-tools**: sqlcmd and bcp command-line utilities

### Install SQL Server Command Line Utilities

#### macOS

```bash
# Install Homebrew if not already installed
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Add Microsoft repository
brew tap microsoft/mssql-release https://github.com/Microsoft/homebrew-mssql-release
brew update

# Install mssql-tools18 (recommended for TLS support)
brew install mssql-tools18

# Verify installation
/opt/homebrew/opt/mssql-tools18/bin/sqlcmd -?
```

**Note**: On Apple Silicon Macs, the path may be `/opt/homebrew/opt/mssql-tools18/bin/`

#### Linux (Ubuntu/Debian)

```bash
# Import Microsoft GPG key
curl https://packages.microsoft.com/keys/microsoft.asc | sudo apt-key add -

# Add Microsoft repository
curl https://packages.microsoft.com/config/ubuntu/$(lsb_release -rs)/prod.list | \
  sudo tee /etc/apt/sources.list.d/msprod.list

# Update package list
sudo apt-get update

# Install mssql-tools and dependencies
sudo ACCEPT_EULA=Y apt-get install -y mssql-tools18 unixodbc-dev

# Add to PATH
echo 'export PATH="$PATH:/opt/mssql-tools18/bin"' >> ~/.bashrc
source ~/.bashrc

# Verify installation
sqlcmd -?
```

#### Linux (Red Hat/CentOS)

```bash
# Add Microsoft repository
sudo curl -o /etc/yum.repos.d/msprod.repo \
  https://packages.microsoft.com/config/rhel/8/prod.repo

# Install mssql-tools
sudo yum install -y mssql-tools18 unixODBC-devel

# Add to PATH
echo 'export PATH="$PATH:/opt/mssql-tools18/bin"' >> ~/.bashrc
source ~/.bashrc

# Verify installation
sqlcmd -?
```

### Install Node.js

#### Using nvm (Recommended)

```bash
# Install nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash

# Load nvm
source ~/.bashrc  # or ~/.zshrc

# Install Node.js 18+
nvm install 18
nvm use 18

# Verify
node --version  # Should show v18.x.x or higher
```

#### Using Package Manager

**macOS:**
```bash
brew install node@18
```

**Ubuntu/Debian:**
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

## Installation Steps

### 1. Clone the Repository

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/mssql-tools-mcp.git
cd mssql-tools-mcp
```

### 2. Install Dependencies

```bash
npm install
```

This will install:
- `@modelcontextprotocol/sdk` - MCP SDK
- TypeScript and build dependencies

### 3. Build the Project

```bash
npm run build
```

This compiles TypeScript to JavaScript in the `dist/` directory.

### 4. Verify Build

```bash
# Check that dist/index.js exists and is executable
ls -la dist/index.js

# Should show: -rwxr-xr-x ... dist/index.js
```

### 5. Set Up Test Environment (Optional)

Create a `.env.test` file for testing:

```bash
cat > .env.test << 'EOF'
MSSQL_SERVER=localhost
MSSQL_DATABASE=master
MSSQL_USERNAME=sa
MSSQL_PASSWORD=YourTestPassword123
LOG_LEVEL=debug
EOF
```

**⚠️ Security Warning**: Never commit this file to version control. It's in `.gitignore`.

## Testing the Installation

### Quick Test

Test the MCP server starts correctly:

```bash
# The server should start and print initialization messages to stderr
node dist/index.js

# You should see:
# [timestamp] [INFO] MSSQL Tools MCP Server v2.0 starting...
# [timestamp] [INFO] MSSQL Tools MCP Server running on stdio
# [timestamp] [INFO] Connection pool enabled ...

# Press Ctrl+C to stop
```

### Test with MCP Inspector

Use the MCP Inspector tool to interactively test your server:

```bash
# Install MCP Inspector globally
npm install -g @modelcontextprotocol/inspector

# Run inspector
npx @modelcontextprotocol/inspector node dist/index.js
```

This opens a web interface where you can:
- List available tools
- Test tool calls
- View resources and prompts
- See logs in real-time

### Manual Connection Test

Test database connectivity:

```bash
# Test sqlcmd directly
sqlcmd -S localhost -U sa -P 'YourPassword123' -Q "SELECT @@VERSION"

# If this works, the MCP server should work too
```

## Platform Setup

### Claude Desktop

Claude Desktop has native MCP support built-in.

#### Installation

1. **Install Claude Desktop**: Download from [claude.ai](https://claude.ai/download)

2. **Locate config file**:
   - **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - **Linux**: `~/.config/Claude/claude_desktop_config.json`

3. **Edit configuration**:

```json
{
  "mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/absolute/path/to/mssql-tools-mcp/dist/index.js"],
      "env": {
        "MSSQL_SERVER": "localhost",
        "MSSQL_DATABASE": "master",
        "MSSQL_USERNAME": "sa",
        "MSSQL_PASSWORD": "YourPassword123",
        "LOG_LEVEL": "info"
      }
    }
  }
}
```

**Important**: Use absolute paths, not `~` or relative paths.

4. **Restart Claude Desktop**

5. **Verify**: In Claude Desktop, you should see MCP tools available. Try asking:
   - "What MCP tools are available?"
   - "List the databases on my SQL Server"
   - "Show me the tables in the master database"

#### Viewing Logs

Open Developer Tools in Claude Desktop:
- **macOS**: `View > Developer > Developer Tools` or `Cmd+Option+I`
- **Linux**: `View > Developer > Developer Tools` or `Ctrl+Shift+I`

Check the Console tab for MCP server logs.

### VSCode (Cline/Claude Dev)

VSCode can use MCP servers through extensions like Cline (formerly Claude Dev).

#### Using Cline Extension

1. **Install Cline Extension**:
   - Open VSCode
   - Go to Extensions (`Cmd+Shift+X` or `Ctrl+Shift+X`)
   - Search for "Cline"
   - Click Install

2. **Configure Cline**:
   - Open VSCode Settings (`Cmd+,` or `Ctrl+,`)
   - Search for "Cline"
   - Find "MCP Servers" setting
   - Click "Edit in settings.json"

3. **Add MCP Server Configuration**:

Add to your VSCode `settings.json`:

```json
{
  "cline.mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/absolute/path/to/mssql-tools-mcp/dist/index.js"],
      "env": {
        "MSSQL_SERVER": "localhost",
        "MSSQL_DATABASE": "master",
        "LOG_LEVEL": "info"
      }
    }
  }
}
```

4. **Restart VSCode**

5. **Test**:
   - Open Cline sidebar
   - Ask: "What databases are available on my SQL Server?"
   - Ask: "Show me the schema for the Users table"

#### Using Continue Extension

Continue is another VSCode extension with MCP support:

1. **Install Continue Extension**
2. **Configure** in `~/.continue/config.json`:

```json
{
  "mcpServers": [
    {
      "name": "mssql-tools",
      "command": "node",
      "args": ["/absolute/path/to/mssql-tools-mcp/dist/index.js"],
      "env": {
        "MSSQL_SERVER": "localhost",
        "MSSQL_DATABASE": "master"
      }
    }
  ]
}
```

### Claude Code CLI

Claude Code is Anthropic's official CLI tool with MCP support.

#### Installation

```bash
# Install Claude Code globally
npm install -g @anthropic-ai/claude-code

# Or use npx
npx @anthropic-ai/claude-code
```

#### Configuration

1. **Create MCP config** at `~/.config/claude-code/mcp_config.json`:

```json
{
  "mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/absolute/path/to/mssql-tools-mcp/dist/index.js"],
      "env": {
        "MSSQL_SERVER": "localhost",
        "MSSQL_DATABASE": "master",
        "MSSQL_USERNAME": "sa",
        "MSSQL_PASSWORD": "YourPassword123",
        "LOG_LEVEL": "info"
      }
    }
  }
}
```

2. **Run Claude Code**:

```bash
claude-code
```

3. **Test with prompts**:
   - "List databases on my SQL Server"
   - "Show me tables in the AdventureWorks database"
   - "Execute: SELECT TOP 10 * FROM sys.databases"

#### Using Connection Profiles

For security, use connection profiles:

```json
{
  "mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/absolute/path/to/mssql-tools-mcp/dist/index.js"],
      "env": {
        "LOG_LEVEL": "info",

        "MSSQL_PROFILE_LOCAL_SERVER": "localhost",
        "MSSQL_PROFILE_LOCAL_DATABASE": "master",
        "MSSQL_PROFILE_LOCAL_USERNAME": "sa",
        "MSSQL_PROFILE_LOCAL_PASSWORD": "YourPassword123",

        "MSSQL_PROFILE_PROD_SERVER": "prod-db.example.com",
        "MSSQL_PROFILE_PROD_DATABASE": "MainDB"
      }
    }
  }
}
```

Then use in queries:
- "Using the local profile, list all databases"
- "Using the prod profile, show me the Users table schema"

### GitHub Copilot

GitHub Copilot's MCP support varies by implementation.

#### Copilot CLI with MCP

If using Copilot CLI with MCP support:

1. **Install GitHub Copilot CLI**:
```bash
gh extension install github/gh-copilot
```

2. **Configure MCP** (if supported in your version):

Create `~/.github-copilot/mcp_servers.json`:

```json
{
  "mssql-tools": {
    "command": "node",
    "args": ["/absolute/path/to/mssql-tools-mcp/dist/index.js"],
    "env": {
      "MSSQL_SERVER": "localhost",
      "LOG_LEVEL": "info"
    }
  }
}
```

3. **Use with Copilot**:
```bash
gh copilot suggest "List databases on SQL Server"
```

#### VSCode GitHub Copilot Chat

VSCode GitHub Copilot Chat may support MCP through workspace configuration:

Add to `.vscode/settings.json` in your project:

```json
{
  "github.copilot.advanced": {
    "mcpServers": {
      "mssql-tools": {
        "command": "node",
        "args": ["${workspaceFolder}/mssql-tools-mcp/dist/index.js"],
        "env": {
          "MSSQL_SERVER": "localhost"
        }
      }
    }
  }
}
```

**Note**: MCP support in GitHub Copilot is evolving. Check the latest documentation.

### Gemini CLI

Google's Gemini CLI with MCP support.

#### Installation

```bash
# Install Gemini CLI (if available)
npm install -g @google/gemini-cli

# Or use gcloud CLI with Gemini
gcloud components install gemini
```

#### Configuration

Create `~/.gemini/mcp_config.json`:

```json
{
  "mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/absolute/path/to/mssql-tools-mcp/dist/index.js"],
      "env": {
        "MSSQL_SERVER": "localhost",
        "MSSQL_DATABASE": "master",
        "LOG_LEVEL": "info"
      }
    }
  }
}
```

#### Usage

```bash
# Start Gemini CLI with MCP
gemini chat --mcp-config ~/.gemini/mcp_config.json

# Test queries
> List all databases on my SQL Server
> Show me the schema for the Users table
> Execute a health check on the database
```

**Note**: Gemini CLI MCP support may vary. Check Google's latest documentation.

## Verification Tests

### Test Checklist

Run through these tests to verify everything works:

#### 1. Connection Test
```
Ask the LLM: "Test the connection to my SQL Server"
Expected: Success message with server version
```

#### 2. List Databases
```
Ask: "List all databases on my SQL Server"
Expected: JSON array of database names
```

#### 3. Schema Exploration
```
Ask: "Show me all tables in the master database"
Expected: List of tables with schema information
```

#### 4. Execute Query
```
Ask: "Execute this query: SELECT TOP 5 name, create_date FROM sys.databases"
Expected: JSON results with 5 rows
```

#### 5. Describe Table
```
Ask: "Describe the structure of the sys.databases table"
Expected: Column names, types, keys
```

#### 6. Connection Pool Stats
```
Ask: "Show me the connection pool statistics"
Expected: JSON with total, inUse, idle, maxConnections
```

#### 7. Use Prompt Template
```
Ask: "Run the database health check prompt"
Expected: Diagnostic query results
```

#### 8. Export Data (if you have a test table)
```
Ask: "Export the sys.databases table to /tmp/databases.csv"
Expected: Success message with row count
```

### Automated Test Script

Create a test script `test-mcp.sh`:

```bash
#!/bin/bash

echo "Testing MSSQL Tools MCP Server..."

# Test 1: Server starts
echo "Test 1: Server starts"
timeout 5s node dist/index.js &
PID=$!
sleep 2
if kill -0 $PID 2>/dev/null; then
    echo "✓ Server started successfully"
    kill $PID
else
    echo "✗ Server failed to start"
    exit 1
fi

# Test 2: sqlcmd available
echo "Test 2: sqlcmd available"
if command -v sqlcmd &> /dev/null; then
    echo "✓ sqlcmd found"
else
    echo "✗ sqlcmd not found"
    exit 1
fi

# Test 3: bcp available
echo "Test 3: bcp available"
if command -v bcp &> /dev/null; then
    echo "✓ bcp found"
else
    echo "✗ bcp not found"
    exit 1
fi

# Test 4: Build artifacts exist
echo "Test 4: Build artifacts"
if [ -f "dist/index.js" ]; then
    echo "✓ Built files exist"
else
    echo "✗ Built files missing"
    exit 1
fi

echo ""
echo "All tests passed! ✓"
```

Run it:
```bash
chmod +x test-mcp.sh
./test-mcp.sh
```

## Troubleshooting

### Server Won't Start

**Problem**: Server exits immediately or shows errors

**Solutions**:
1. Check Node.js version: `node --version` (must be 18+)
2. Rebuild: `npm run build`
3. Check for syntax errors: `npx tsc --noEmit`
4. Enable debug logging: Set `LOG_LEVEL=debug`

### sqlcmd Not Found

**Problem**: Error "Command 'sqlcmd' not found"

**Solutions**:
1. Verify installation: `which sqlcmd`
2. Check PATH: `echo $PATH | grep mssql-tools`
3. Set explicit path in config:
   ```json
   {
     "env": {
       "SQLCMD_PATH": "/opt/mssql-tools18/bin/sqlcmd"
     }
   }
   ```

### Connection Failures

**Problem**: Cannot connect to SQL Server

**Solutions**:
1. Test direct connection: `sqlcmd -S localhost -U sa -P 'password' -Q "SELECT 1"`
2. Check SQL Server is running
3. Verify firewall allows port 1433
4. Enable SQL Server authentication (if using SQL auth)
5. Try `test_connection` tool for detailed diagnostics

### Permission Denied

**Problem**: File permission errors

**Solutions**:
```bash
# Make index.js executable
chmod +x dist/index.js

# Fix npm permissions
sudo chown -R $(whoami) ~/.npm
```

### MCP Server Not Appearing in Client

**Problem**: LLM client doesn't show MCP tools

**Solutions**:
1. Restart the client application completely
2. Check config file syntax (use JSON validator)
3. Ensure absolute paths in config
4. Check client logs/developer console
5. Verify server starts manually: `node dist/index.js`

### SSL/TLS Certificate Errors

**Problem**: Certificate validation errors

**Solutions**:
Add to config:
```json
{
  "env": {
    "MSSQL_TRUST_SERVER_CERTIFICATE": "true"
  }
}
```

Or in queries:
```json
{
  "server": "myserver.com",
  "trustServerCertificate": true
}
```

### Environment Variables Not Working

**Problem**: Environment variables not being read

**Solutions**:
1. Ensure variables are in the MCP server config, not system environment
2. Restart client after changing config
3. Use absolute paths, not `~`
4. Check variable names are correct (case-sensitive)

## Getting Help

### View Logs

- **Claude Desktop**: Help > Developer > Developer Tools > Console
- **VSCode**: Output panel > Select extension
- **CLI**: Stderr output (logs go to stderr, not stdout)

### Enable Debug Mode

Add to all configs:
```json
{
  "env": {
    "LOG_LEVEL": "debug",
    "MSSQL_MCP_LOGGING": "true"
  }
}
```

### Report Issues

When reporting issues, include:
1. Platform (Claude Desktop, VSCode, etc.)
2. Operating system and version
3. Node.js version: `node --version`
4. mssql-tools version: `sqlcmd -?` (first line)
5. Error messages (full text)
6. MCP server logs (with DEBUG enabled)
7. Steps to reproduce

## Next Steps

- See [CONFIGURATION.md](CONFIGURATION.md) for advanced configuration
- See [README.md](README.md) for full feature documentation
- Set up connection profiles for frequently-used databases
- Integrate with secret managers for production use
- Explore MCP prompt templates for common database tasks

---

**Ready to use!** Start asking your LLM to interact with SQL Server using natural language.
