/**
 * Connection pooling and management
 * Maintains reusable connection contexts and manages lifecycle
 */

import { ServerConfig, PooledConnection, ConnectionPoolConfig } from './types.js';
import { logger } from './logger.js';
import { configManager } from './config.js';

export class ConnectionPool {
  private static instance: ConnectionPool;
  private connections: Map<string, PooledConnection>;
  private config: ConnectionPoolConfig;
  private cleanupInterval: NodeJS.Timeout | null = null;

  private constructor() {
    this.connections = new Map();
    this.config = configManager.getPoolConfig();
    this.startCleanup();

    logger.info('Connection pool initialized', {
      maxConnections: this.config.maxConnections,
      idleTimeout: this.config.idleTimeout,
      acquireTimeout: this.config.acquireTimeout,
    });
  }

  static getInstance(): ConnectionPool {
    if (!ConnectionPool.instance) {
      ConnectionPool.instance = new ConnectionPool();
    }
    return ConnectionPool.instance;
  }

  /**
   * Generate a unique key for a server configuration
   */
  private getConnectionKey(config: ServerConfig): string {
    const parts = [
      config.server,
      config.database || '',
      config.username || '',
      config.port || '',
    ];
    return parts.join('::');
  }

  /**
   * Get or create a pooled connection
   */
  async acquire(config: ServerConfig): Promise<string> {
    const key = this.getConnectionKey(config);

    // Check if connection exists and is available
    let connection = this.connections.get(key);

    if (connection) {
      // Update last used time
      connection.lastUsed = new Date();
      connection.inUse = true;

      logger.debug('Reusing pooled connection', { connectionId: connection.id, key });
      return connection.id;
    }

    // Create new connection if pool not full
    if (this.connections.size >= this.config.maxConnections) {
      // Try to find and remove an idle connection
      const removed = this.removeOldestIdleConnection();
      if (!removed) {
        logger.warn('Connection pool full, removing oldest connection');
        this.removeOldestConnection();
      }
    }

    // Create new connection
    connection = {
      id: this.generateConnectionId(),
      config: { ...config }, // Clone config
      createdAt: new Date(),
      lastUsed: new Date(),
      inUse: true,
    };

    this.connections.set(key, connection);

    logger.info('Created new pooled connection', {
      connectionId: connection.id,
      key,
      totalConnections: this.connections.size,
    });

    return connection.id;
  }

  /**
   * Release a connection back to the pool
   */
  release(connectionId: string): void {
    for (const [key, connection] of this.connections) {
      if (connection.id === connectionId) {
        connection.inUse = false;
        connection.lastUsed = new Date();

        logger.debug('Released connection back to pool', { connectionId, key });
        return;
      }
    }

    logger.warn('Attempted to release unknown connection', { connectionId });
  }

  /**
   * Get connection config by ID
   */
  getConnectionConfig(connectionId: string): ServerConfig | null {
    for (const connection of this.connections.values()) {
      if (connection.id === connectionId) {
        return connection.config;
      }
    }
    return null;
  }

  /**
   * Remove a specific connection
   */
  remove(connectionId: string): void {
    for (const [key, connection] of this.connections) {
      if (connection.id === connectionId) {
        this.connections.delete(key);
        logger.info('Removed connection from pool', { connectionId, key });
        return;
      }
    }
  }

  /**
   * Get pool statistics
   */
  getStats(): {
    total: number;
    inUse: number;
    idle: number;
    maxConnections: number;
  } {
    let inUse = 0;
    let idle = 0;

    for (const connection of this.connections.values()) {
      if (connection.inUse) {
        inUse++;
      } else {
        idle++;
      }
    }

    return {
      total: this.connections.size,
      inUse,
      idle,
      maxConnections: this.config.maxConnections,
    };
  }

  /**
   * Clear all connections
   */
  clear(): void {
    const count = this.connections.size;
    this.connections.clear();
    logger.info('Cleared all connections from pool', { count });
  }

  /**
   * Start periodic cleanup of idle connections
   */
  private startCleanup(): void {
    // Run cleanup every minute
    this.cleanupInterval = setInterval(() => {
      this.cleanupIdleConnections();
    }, 60000);

    // Allow process to exit even if interval is running
    if (this.cleanupInterval.unref) {
      this.cleanupInterval.unref();
    }
  }

  /**
   * Stop cleanup interval
   */
  stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Remove connections that have been idle too long
   */
  private cleanupIdleConnections(): void {
    const now = Date.now();
    const removed: string[] = [];

    for (const [key, connection] of this.connections) {
      if (!connection.inUse) {
        const idleTime = now - connection.lastUsed.getTime();
        if (idleTime > this.config.idleTimeout) {
          this.connections.delete(key);
          removed.push(connection.id);
        }
      }
    }

    if (removed.length > 0) {
      logger.info('Cleaned up idle connections', {
        count: removed.length,
        connectionIds: removed,
      });
    }
  }

  /**
   * Remove the oldest idle connection
   */
  private removeOldestIdleConnection(): boolean {
    let oldestKey: string | null = null;
    let oldestTime = Date.now();

    for (const [key, connection] of this.connections) {
      if (!connection.inUse && connection.lastUsed.getTime() < oldestTime) {
        oldestTime = connection.lastUsed.getTime();
        oldestKey = key;
      }
    }

    if (oldestKey) {
      const connection = this.connections.get(oldestKey)!;
      this.connections.delete(oldestKey);
      logger.info('Removed oldest idle connection', { connectionId: connection.id });
      return true;
    }

    return false;
  }

  /**
   * Remove the oldest connection (even if in use)
   */
  private removeOldestConnection(): void {
    let oldestKey: string | null = null;
    let oldestTime = Date.now();

    for (const [key, connection] of this.connections) {
      if (connection.createdAt.getTime() < oldestTime) {
        oldestTime = connection.createdAt.getTime();
        oldestKey = key;
      }
    }

    if (oldestKey) {
      const connection = this.connections.get(oldestKey)!;
      this.connections.delete(oldestKey);
      logger.warn('Removed oldest connection (was in use)', { connectionId: connection.id });
    }
  }

  /**
   * Generate a unique connection ID
   */
  private generateConnectionId(): string {
    return `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Shutdown the pool
   */
  shutdown(): void {
    this.stopCleanup();
    this.clear();
    logger.info('Connection pool shut down');
  }
}

export const connectionPool = ConnectionPool.getInstance();
