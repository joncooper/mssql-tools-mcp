# Configuration Guide

This guide explains how to configure the MSSQL Tools MCP Server for optimal security and convenience.

## Table of Contents

- [Claude Desktop Configuration](#claude-desktop-configuration)
- [Environment Variables](#environment-variables)
- [Connection Profiles](#connection-profiles)
- [Secure Credential Storage](#secure-credential-storage)
- [Logging Configuration](#logging-configuration)
- [Connection Pool Settings](#connection-pool-settings)

## Claude Desktop Configuration

### Basic Configuration

Add the MCP server to your Claude Desktop configuration file:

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

### Configuration with Environment Variables

Pass environment variables for default connection and logging:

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
        "LOG_LEVEL": "info",
        "MSSQL_MCP_LOGGING": "true"
      }
    }
  }
}
```

## Environment Variables

### Connection Variables

These provide default connection settings that can be used when credentials are not specified in tool calls:

| Variable | Description | Example |
|----------|-------------|---------|
| `MSSQL_SERVER` | Default SQL Server instance | `localhost` or `server.example.com,1433` |
| `MSSQL_DATABASE` | Default database name | `master` |
| `MSSQL_USERNAME` | Default SQL Server username | `sa` |
| `MSSQL_PASSWORD` | Default SQL Server password | `YourPassword123` |
| `MSSQL_PORT` | Default port number | `1433` |
| `MSSQL_TRUST_SERVER_CERTIFICATE` | Trust self-signed certificates | `true` or `false` |

### Command Path Variables

Override default command paths if mssql-tools is installed in a custom location:

| Variable | Description | Default |
|----------|-------------|---------|
| `SQLCMD_PATH` | Full path to sqlcmd command | `sqlcmd` (uses PATH) |
| `BCP_PATH` | Full path to bcp command | `bcp` (uses PATH) |

### Logging Variables

Control logging behavior:

| Variable | Description | Values |
|----------|-------------|--------|
| `LOG_LEVEL` | Logging verbosity | `debug`, `info`, `warn`, `error` |
| `MSSQL_MCP_LOGGING` | Enable/disable logging | `true` or `false` |

### Connection Pool Variables

Configure connection pooling behavior:

| Variable | Description | Default |
|----------|-------------|---------|
| `MSSQL_POOL_MAX_CONNECTIONS` | Maximum pooled connections | `10` |
| `MSSQL_POOL_IDLE_TIMEOUT` | Idle timeout in milliseconds | `300000` (5 min) |
| `MSSQL_POOL_ACQUIRE_TIMEOUT` | Acquire timeout in milliseconds | `30000` (30 sec) |

## Connection Profiles

Connection profiles allow you to define named connection configurations that can be referenced by name instead of providing credentials each time.

### Defining Profiles via Environment Variables

Use the pattern `MSSQL_PROFILE_<NAME>_<PROPERTY>`:

```json
{
  "mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/absolute/path/to/mssql-tools-mcp/dist/index.js"],
      "env": {
        "MSSQL_PROFILE_PRODUCTION_SERVER": "prod-db.example.com",
        "MSSQL_PROFILE_PRODUCTION_DATABASE": "MainDB",
        "MSSQL_PROFILE_PRODUCTION_USERNAME": "app_user",
        "MSSQL_PROFILE_PRODUCTION_DESCRIPTION": "Production database",

        "MSSQL_PROFILE_DEV_SERVER": "localhost",
        "MSSQL_PROFILE_DEV_DATABASE": "DevDB",
        "MSSQL_PROFILE_DEV_USERNAME": "dev_user",
        "MSSQL_PROFILE_DEV_DESCRIPTION": "Development database"
      }
    }
  }
}
```

### Using Connection Profiles

Once defined, use profiles in tool calls:

```typescript
// Instead of providing server, database, username, password...
{
  "connectionProfile": "production",
  "query": "SELECT * FROM Users"
}
```

You can override specific properties:

```typescript
{
  "connectionProfile": "production",
  "password": "different-password",  // Override just the password
  "query": "SELECT * FROM Users"
}
```

### Available as MCP Resources

Connection profiles are automatically exposed as MCP resources:

- `mssql://connection/production`
- `mssql://connection/dev`

This allows the LLM to discover available connections without hardcoding.

## Secure Credential Storage

### Option 1: Environment Variables (Basic)

Store credentials in Claude Desktop config (shown above). This is convenient but credentials are stored in plain text.

### Option 2: External Secret Management

For production use, integrate with external secret management:

#### Using AWS Secrets Manager

```bash
# Store credentials in AWS Secrets Manager
aws secretsmanager create-secret \
  --name mssql-production \
  --secret-string '{"username":"sa","password":"YourPassword123"}'
```

Create a wrapper script that fetches secrets:

```bash
#!/bin/bash
# start-mssql-mcp.sh

export MSSQL_SERVER="prod-db.example.com"
export MSSQL_DATABASE="MainDB"

# Fetch credentials from AWS Secrets Manager
SECRET=$(aws secretsmanager get-secret-value --secret-id mssql-production --query SecretString --output text)
export MSSQL_USERNAME=$(echo $SECRET | jq -r .username)
export MSSQL_PASSWORD=$(echo $SECRET | jq -r .password)

# Start MCP server
node /path/to/mssql-tools-mcp/dist/index.js
```

Update Claude Desktop config:

```json
{
  "mcpServers": {
    "mssql-tools": {
      "command": "/path/to/start-mssql-mcp.sh"
    }
  }
}
```

#### Using Azure Key Vault

```bash
#!/bin/bash
# start-mssql-mcp.sh

export MSSQL_SERVER="prod-db.example.com"
export MSSQL_DATABASE="MainDB"

# Fetch credentials from Azure Key Vault
export MSSQL_USERNAME=$(az keyvault secret show --vault-name MyVault --name sql-username --query value -o tsv)
export MSSQL_PASSWORD=$(az keyvault secret show --vault-name MyVault --name sql-password --query value -o tsv)

node /path/to/mssql-tools-mcp/dist/index.js
```

#### Using 1Password CLI

```bash
#!/bin/bash
# start-mssql-mcp.sh

export MSSQL_SERVER="prod-db.example.com"
export MSSQL_DATABASE="MainDB"
export MSSQL_USERNAME=$(op read "op://Production/SQL Server/username")
export MSSQL_PASSWORD=$(op read "op://Production/SQL Server/password")

node /path/to/mssql-tools-mcp/dist/index.js
```

### Option 3: Use Windows Authentication

For Windows or domain-joined systems, use trusted authentication (no password needed):

```json
{
  "mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/absolute/path/to/mssql-tools-mcp/dist/index.js"],
      "env": {
        "MSSQL_SERVER": "localhost",
        "MSSQL_DATABASE": "master"
        // No username/password - uses current Windows user
      }
    }
  }
}
```

## Logging Configuration

### Development

Enable debug logging for troubleshooting:

```json
{
  "env": {
    "LOG_LEVEL": "debug",
    "MSSQL_MCP_LOGGING": "true"
  }
}
```

### Production

Use info or warn level for production:

```json
{
  "env": {
    "LOG_LEVEL": "warn",
    "MSSQL_MCP_LOGGING": "true"
  }
}
```

### Disable Logging

```json
{
  "env": {
    "MSSQL_MCP_LOGGING": "false"
  }
}
```

Logs are written to stderr and can be viewed in Claude Desktop's developer console (Help > Developer Tools).

## Connection Pool Settings

The connection pool maintains reusable connections to improve performance.

### Default Settings

- Max connections: 10
- Idle timeout: 5 minutes
- Acquire timeout: 30 seconds

### Custom Pool Configuration

```json
{
  "env": {
    "MSSQL_POOL_MAX_CONNECTIONS": "20",
    "MSSQL_POOL_IDLE_TIMEOUT": "600000",
    "MSSQL_POOL_ACQUIRE_TIMEOUT": "60000"
  }
}
```

### Monitoring Pool Statistics

Use the `pool_stats` tool to check connection pool status:

```json
{
  "total": 5,
  "inUse": 2,
  "idle": 3,
  "maxConnections": 10
}
```

### Clearing the Pool

Use `clear_pool` tool when connections become stale or after configuration changes.

## Complete Example Configuration

Here's a complete example combining multiple profiles and secure practices:

```json
{
  "mcpServers": {
    "mssql-tools": {
      "command": "node",
      "args": ["/absolute/path/to/mssql-tools-mcp/dist/index.js"],
      "env": {
        "LOG_LEVEL": "info",
        "MSSQL_MCP_LOGGING": "true",

        "MSSQL_POOL_MAX_CONNECTIONS": "15",
        "MSSQL_POOL_IDLE_TIMEOUT": "300000",

        "MSSQL_PROFILE_LOCAL_SERVER": "localhost",
        "MSSQL_PROFILE_LOCAL_DATABASE": "master",
        "MSSQL_PROFILE_LOCAL_DESCRIPTION": "Local SQL Server",

        "MSSQL_PROFILE_DEV_SERVER": "dev-db.example.com,1433",
        "MSSQL_PROFILE_DEV_DATABASE": "DevDB",
        "MSSQL_PROFILE_DEV_USERNAME": "dev_user",
        "MSSQL_PROFILE_DEV_TRUST_CERT": "true",
        "MSSQL_PROFILE_DEV_DESCRIPTION": "Development database",

        "MSSQL_PROFILE_STAGING_SERVER": "staging-db.example.com",
        "MSSQL_PROFILE_STAGING_DATABASE": "StagingDB",
        "MSSQL_PROFILE_STAGING_USERNAME": "staging_user",
        "MSSQL_PROFILE_STAGING_DESCRIPTION": "Staging environment"
      }
    }
  }
}
```

**Note**: Passwords for dev and staging should be provided via secure secret management or when making tool calls.

## Security Best Practices

1. **Never commit credentials** to version control
2. **Use connection profiles** for frequently accessed databases
3. **Prefer Windows Authentication** when possible
4. **Use secret management** for production credentials
5. **Rotate passwords** regularly
6. **Use least privilege** - grant only necessary database permissions
7. **Enable TLS/SSL** for remote connections
8. **Monitor logs** for suspicious activity
9. **Clear the pool** after credential changes
10. **Use environment-specific profiles** to prevent production mistakes
