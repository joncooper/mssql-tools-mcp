/**
 * Type definitions for MSSQL Tools MCP Server
 */

export interface ServerConfig {
  server: string;
  database?: string;
  username?: string;
  password?: string;
  port?: number;
  trustServerCertificate?: boolean;
}

export interface ConnectionProfile {
  name: string;
  server: string;
  database?: string;
  username?: string;
  port?: number;
  trustServerCertificate?: boolean;
  description?: string;
}

export interface QueryOptions {
  timeout?: number;
  maxRows?: number;
  offset?: number;
  outputFormat?: 'json' | 'text';
}

export interface QueryResult {
  columns: string[];
  rows: Array<Record<string, any>>;
  rowCount: number;
  executionTime?: number;
}

export interface BcpOptions {
  format?: 'native' | 'character' | 'wide' | 'unicode';
  fieldTerminator?: string;
  rowTerminator?: string;
  batchSize?: number;
  firstRow?: number;
  lastRow?: number;
  formatFile?: string;
  errorFile?: string;
  maxErrors?: number;
}

export interface BcpProgress {
  rowsProcessed: number;
  totalRows?: number;
  startTime: Date;
  lastUpdate: Date;
  status: 'running' | 'completed' | 'failed';
  error?: string;
}

export interface ConnectionPoolConfig {
  maxConnections: number;
  idleTimeout: number; // milliseconds
  acquireTimeout: number; // milliseconds
}

export interface PooledConnection {
  id: string;
  config: ServerConfig;
  createdAt: Date;
  lastUsed: Date;
  inUse: boolean;
}

export interface SchemaTable {
  schema: string;
  name: string;
  type: string;
  rowCount?: number;
}

export interface SchemaColumn {
  name: string;
  dataType: string;
  maxLength?: number;
  precision?: number;
  scale?: number;
  isNullable: boolean;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  defaultValue?: string;
}

export interface StoredProcedure {
  schema: string;
  name: string;
  definition?: string;
  parameters?: ProcedureParameter[];
}

export interface ProcedureParameter {
  name: string;
  dataType: string;
  maxLength?: number;
  isOutput: boolean;
}

export interface LogLevel {
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  timestamp: Date;
  context?: Record<string, any>;
}

export interface TransactionContext {
  id: string;
  config: ServerConfig;
  startedAt: Date;
  queries: string[];
  status: 'active' | 'committed' | 'rolled_back';
}
