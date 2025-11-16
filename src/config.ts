/**
 * Configuration management with environment variable support
 */

import { ServerConfig, ConnectionPoolConfig } from './types.js';
import { logger } from './logger.js';

export class ConfigManager {
  private static instance: ConfigManager;

  private constructor() {
    this.loadEnvironmentConfig();
  }

  static getInstance(): ConfigManager {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager();
    }
    return ConfigManager.instance;
  }

  private loadEnvironmentConfig(): void {
    logger.debug('Loading configuration from environment variables');

    // Log available connection environment variables (without passwords)
    if (process.env.MSSQL_SERVER) {
      logger.debug('Found MSSQL_SERVER environment variable');
    }
    if (process.env.MSSQL_DATABASE) {
      logger.debug('Found MSSQL_DATABASE environment variable');
    }
    if (process.env.MSSQL_USERNAME) {
      logger.debug('Found MSSQL_USERNAME environment variable');
    }
    if (process.env.MSSQL_PASSWORD) {
      logger.debug('Found MSSQL_PASSWORD environment variable (value hidden)');
    }
  }

  /**
   * Merge arguments with environment variables
   * Arguments take precedence over environment variables
   */
  mergeWithEnvironment(config: Partial<ServerConfig>): ServerConfig {
    const merged: ServerConfig = {
      server: config.server || process.env.MSSQL_SERVER || 'localhost',
      database: config.database || process.env.MSSQL_DATABASE,
      username: config.username || process.env.MSSQL_USERNAME,
      password: config.password || process.env.MSSQL_PASSWORD,
      port: config.port || (process.env.MSSQL_PORT ? parseInt(process.env.MSSQL_PORT) : undefined),
      trustServerCertificate: config.trustServerCertificate ??
        (process.env.MSSQL_TRUST_SERVER_CERTIFICATE === 'true'),
    };

    logger.debug('Merged configuration', {
      server: merged.server,
      database: merged.database,
      username: merged.username,
      hasPassword: !!merged.password,
      port: merged.port,
      trustServerCertificate: merged.trustServerCertificate,
    });

    return merged;
  }

  /**
   * Get default connection from environment
   */
  getDefaultConnection(): ServerConfig | null {
    if (!process.env.MSSQL_SERVER) {
      return null;
    }

    return {
      server: process.env.MSSQL_SERVER,
      database: process.env.MSSQL_DATABASE,
      username: process.env.MSSQL_USERNAME,
      password: process.env.MSSQL_PASSWORD,
      port: process.env.MSSQL_PORT ? parseInt(process.env.MSSQL_PORT) : undefined,
      trustServerCertificate: process.env.MSSQL_TRUST_SERVER_CERTIFICATE === 'true',
    };
  }

  /**
   * Get connection pool configuration
   */
  getPoolConfig(): ConnectionPoolConfig {
    return {
      maxConnections: parseInt(process.env.MSSQL_POOL_MAX_CONNECTIONS || '10'),
      idleTimeout: parseInt(process.env.MSSQL_POOL_IDLE_TIMEOUT || '300000'), // 5 minutes
      acquireTimeout: parseInt(process.env.MSSQL_POOL_ACQUIRE_TIMEOUT || '30000'), // 30 seconds
    };
  }

  /**
   * Get command paths
   */
  getSqlcmdPath(): string {
    return process.env.SQLCMD_PATH || 'sqlcmd';
  }

  getBcpPath(): string {
    return process.env.BCP_PATH || 'bcp';
  }
}

export const configManager = ConfigManager.getInstance();
