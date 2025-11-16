/**
 * Custom error classes and error handling utilities
 */

export class MssqlToolsError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly details?: Record<string, any>
  ) {
    super(message);
    this.name = 'MssqlToolsError';
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ConnectionError extends MssqlToolsError {
  constructor(message: string, details?: Record<string, any>) {
    super(message, 'CONNECTION_ERROR', details);
    this.name = 'ConnectionError';
  }
}

export class AuthenticationError extends MssqlToolsError {
  constructor(message: string, details?: Record<string, any>) {
    super(message, 'AUTHENTICATION_ERROR', details);
    this.name = 'AuthenticationError';
  }
}

export class QueryError extends MssqlToolsError {
  constructor(message: string, public readonly query?: string, details?: Record<string, any>) {
    super(message, 'QUERY_ERROR', { ...details, query });
    this.name = 'QueryError';
  }
}

export class TimeoutError extends MssqlToolsError {
  constructor(message: string, public readonly timeoutMs: number) {
    super(message, 'TIMEOUT_ERROR', { timeoutMs });
    this.name = 'TimeoutError';
  }
}

export class CommandNotFoundError extends MssqlToolsError {
  constructor(command: string) {
    super(
      `Command '${command}' not found. Please ensure mssql-tools is installed.`,
      'COMMAND_NOT_FOUND',
      { command }
    );
    this.name = 'CommandNotFoundError';
  }
}

export class InvalidParameterError extends MssqlToolsError {
  constructor(parameter: string, message: string) {
    super(`Invalid parameter '${parameter}': ${message}`, 'INVALID_PARAMETER', { parameter });
    this.name = 'InvalidParameterError';
  }
}

/**
 * Parse error messages from sqlcmd/bcp and convert to appropriate error types
 */
export function parseCommandError(stderr: string, command: string): MssqlToolsError {
  const errorLower = stderr.toLowerCase();

  // Connection errors
  if (errorLower.includes('cannot open server') ||
      errorLower.includes('connection timeout') ||
      errorLower.includes('network-related') ||
      errorLower.includes('tcp provider')) {
    return new ConnectionError(
      'Failed to connect to SQL Server. Check server address, network connectivity, and firewall settings.',
      { originalError: stderr, command }
    );
  }

  // Authentication errors
  if (errorLower.includes('login failed') ||
      errorLower.includes('password') ||
      errorLower.includes('authentication')) {
    return new AuthenticationError(
      'Authentication failed. Check username and password.',
      { originalError: stderr, command }
    );
  }

  // Timeout errors
  if (errorLower.includes('timeout')) {
    return new TimeoutError('Query execution timed out.', 30000);
  }

  // Syntax errors
  if (errorLower.includes('syntax') ||
      errorLower.includes('incorrect syntax')) {
    return new QueryError(
      'SQL syntax error. Check your query for syntax issues.',
      undefined,
      { originalError: stderr, command }
    );
  }

  // Permission errors
  if (errorLower.includes('permission') ||
      errorLower.includes('denied')) {
    return new MssqlToolsError(
      'Permission denied. User does not have required database permissions.',
      'PERMISSION_DENIED',
      { originalError: stderr, command }
    );
  }

  // Database not found
  if (errorLower.includes('cannot open database') ||
      errorLower.includes('database') && errorLower.includes('does not exist')) {
    return new MssqlToolsError(
      'Database does not exist or is not accessible.',
      'DATABASE_NOT_FOUND',
      { originalError: stderr, command }
    );
  }

  // Generic error
  return new MssqlToolsError(
    `Command failed: ${stderr}`,
    'COMMAND_ERROR',
    { originalError: stderr, command }
  );
}

/**
 * Format error for MCP response
 */
export function formatErrorResponse(error: Error): { text: string; isError: true } {
  if (error instanceof MssqlToolsError) {
    let message = `Error (${error.code}): ${error.message}`;

    if (error.details) {
      const filteredDetails = { ...error.details };
      // Don't expose sensitive info
      delete filteredDetails.password;

      if (Object.keys(filteredDetails).length > 0) {
        message += `\n\nDetails: ${JSON.stringify(filteredDetails, null, 2)}`;
      }
    }

    return { text: message, isError: true };
  }

  return { text: `Error: ${error.message}`, isError: true };
}
