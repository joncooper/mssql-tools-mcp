/**
 * Bulk Copy Program (BCP) execution
 */

import { execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import { ServerConfig, BcpOptions, BcpProgress } from './types.js';
import { logger } from './logger.js';
import { parseCommandError, CommandNotFoundError } from './errors.js';
import { configManager } from './config.js';

const execFileAsync = promisify(execFile);

export class BcpExecutor {
  private bcpPath: string | null = null;

  /**
   * Find and cache bcp command path
   */
  async findBcp(): Promise<string> {
    if (this.bcpPath) {
      return this.bcpPath;
    }

    const configPath = configManager.getBcpPath();

    // If config specifies a path, try it first
    if (configPath !== 'bcp') {
      try {
        await fs.access(configPath);
        this.bcpPath = configPath;
        logger.info('Found bcp at configured path', { path: configPath });
        return this.bcpPath;
      } catch {
        logger.warn('Configured bcp path not found', { path: configPath });
      }
    }

    // Try common locations
    const possiblePaths = [
      '/opt/mssql-tools18/bin/bcp',
      '/opt/mssql-tools/bin/bcp',
      '/usr/local/opt/mssql-tools/bin/bcp',
      '/usr/local/opt/mssql-tools18/bin/bcp',
      '/usr/bin/bcp',
      '/usr/local/bin/bcp',
    ];

    for (const path of possiblePaths) {
      try {
        await fs.access(path);
        this.bcpPath = path;
        logger.info('Found bcp', { path });
        return this.bcpPath;
      } catch {
        // Continue to next path
      }
    }

    // Assume it's in PATH
    this.bcpPath = 'bcp';
    logger.info('Using bcp from PATH');
    return this.bcpPath;
  }

  /**
   * Build bcp command arguments
   */
  private buildArgs(
    config: ServerConfig,
    table: string,
    file: string,
    direction: 'in' | 'out' | 'queryout',
    options: BcpOptions = {}
  ): string[] {
    const args: string[] = [];

    // Table or query (for queryout, table is actually the query)
    if (direction === 'queryout') {
      args.push(table); // This is actually a query
    } else if (config.database) {
      args.push(`${config.database}.${table}`);
    } else {
      args.push(table);
    }

    // Direction
    args.push(direction);

    // File
    args.push(file);

    // Server
    const serverArg = config.port ? `${config.server},${config.port}` : config.server;
    args.push('-S', serverArg);

    // Authentication
    if (config.username && config.password) {
      args.push('-U', config.username);
      args.push('-P', config.password);
    } else if (config.username) {
      args.push('-U', config.username);
    } else {
      // Trusted connection
      args.push('-T');
    }

    // Trust server certificate
    if (config.trustServerCertificate) {
      args.push('-C');
    }

    // Format file
    if (options.formatFile) {
      args.push('-f', options.formatFile);
    } else {
      // Format
      if (options.format === 'native') {
        args.push('-n');
      } else if (options.format === 'wide') {
        args.push('-w');
      } else if (options.format === 'unicode') {
        args.push('-N');
      } else {
        // Character format (default)
        args.push('-c');
      }
    }

    // Field terminator
    if (options.fieldTerminator) {
      args.push('-t', options.fieldTerminator);
    }

    // Row terminator
    if (options.rowTerminator) {
      args.push('-r', options.rowTerminator);
    }

    // Batch size
    if (options.batchSize) {
      args.push('-b', options.batchSize.toString());
    }

    // First row
    if (options.firstRow) {
      args.push('-F', options.firstRow.toString());
    }

    // Last row
    if (options.lastRow) {
      args.push('-L', options.lastRow.toString());
    }

    // Error file
    if (options.errorFile) {
      args.push('-e', options.errorFile);
    }

    // Max errors
    if (options.maxErrors) {
      args.push('-m', options.maxErrors.toString());
    }

    return args;
  }

  /**
   * Export table data to file
   */
  async exportTable(
    config: ServerConfig,
    table: string,
    outputFile: string,
    options: BcpOptions = {}
  ): Promise<{ rowsExported: number; message: string }> {
    const bcpPath = await this.findBcp();

    const args = this.buildArgs(config, table, outputFile, 'out', options);

    logger.info('Exporting table with bcp', {
      server: config.server,
      database: config.database,
      table,
      outputFile,
    });

    try {
      const { stdout, stderr } = await execFileAsync(bcpPath, args, {
        maxBuffer: 10 * 1024 * 1024, // 10MB buffer
      });

      const output = stdout + stderr;
      const rowsExported = this.parseRowCount(output);

      logger.info('Table export completed', {
        table,
        rowsExported,
      });

      return {
        rowsExported,
        message: output,
      };
    } catch (error) {
      if (error instanceof Error && error.message.includes('ENOENT')) {
        throw new CommandNotFoundError('bcp');
      }
      throw error;
    }
  }

  /**
   * Import data from file to table
   */
  async importTable(
    config: ServerConfig,
    table: string,
    inputFile: string,
    options: BcpOptions = {}
  ): Promise<{ rowsImported: number; message: string }> {
    const bcpPath = await this.findBcp();

    const args = this.buildArgs(config, table, inputFile, 'in', options);

    logger.info('Importing table with bcp', {
      server: config.server,
      database: config.database,
      table,
      inputFile,
    });

    try {
      const { stdout, stderr } = await execFileAsync(bcpPath, args, {
        maxBuffer: 10 * 1024 * 1024, // 10MB buffer
      });

      const output = stdout + stderr;
      const rowsImported = this.parseRowCount(output);

      logger.info('Table import completed', {
        table,
        rowsImported,
      });

      return {
        rowsImported,
        message: output,
      };
    } catch (error) {
      if (error instanceof Error && error.message.includes('ENOENT')) {
        throw new CommandNotFoundError('bcp');
      }
      throw error;
    }
  }

  /**
   * Export query results to file
   */
  async exportQuery(
    config: ServerConfig,
    query: string,
    outputFile: string,
    options: BcpOptions = {}
  ): Promise<{ rowsExported: number; message: string }> {
    const bcpPath = await this.findBcp();

    const args = this.buildArgs(config, query, outputFile, 'queryout', options);

    logger.info('Exporting query with bcp', {
      server: config.server,
      database: config.database,
      queryLength: query.length,
      outputFile,
    });

    try {
      const { stdout, stderr } = await execFileAsync(bcpPath, args, {
        maxBuffer: 10 * 1024 * 1024, // 10MB buffer
      });

      const output = stdout + stderr;
      const rowsExported = this.parseRowCount(output);

      logger.info('Query export completed', {
        rowsExported,
      });

      return {
        rowsExported,
        message: output,
      };
    } catch (error) {
      if (error instanceof Error && error.message.includes('ENOENT')) {
        throw new CommandNotFoundError('bcp');
      }
      throw error;
    }
  }

  /**
   * Generate a format file for a table
   */
  async generateFormatFile(
    config: ServerConfig,
    table: string,
    formatFile: string,
    options: { format?: 'native' | 'character' | 'wide' | 'unicode' } = {}
  ): Promise<{ message: string }> {
    const bcpPath = await this.findBcp();

    const args: string[] = [];

    // Table
    if (config.database) {
      args.push(`${config.database}.${table}`);
    } else {
      args.push(table);
    }

    // Format command
    args.push('format');
    args.push('nul');

    // Format file
    args.push('-f', formatFile);

    // Server
    const serverArg = config.port ? `${config.server},${config.port}` : config.server;
    args.push('-S', serverArg);

    // Authentication
    if (config.username && config.password) {
      args.push('-U', config.username);
      args.push('-P', config.password);
    } else {
      args.push('-T');
    }

    // Trust server certificate
    if (config.trustServerCertificate) {
      args.push('-C');
    }

    // Format type
    if (options.format === 'native') {
      args.push('-n');
    } else if (options.format === 'wide') {
      args.push('-w');
    } else if (options.format === 'unicode') {
      args.push('-N');
    } else {
      args.push('-c');
    }

    logger.info('Generating format file', {
      table,
      formatFile,
    });

    try {
      const { stdout, stderr } = await execFileAsync(bcpPath, args);

      logger.info('Format file generated', { formatFile });

      return {
        message: stdout + stderr,
      };
    } catch (error) {
      if (error instanceof Error && error.message.includes('ENOENT')) {
        throw new CommandNotFoundError('bcp');
      }
      throw error;
    }
  }

  /**
   * Parse row count from bcp output
   */
  private parseRowCount(output: string): number {
    // Look for patterns like "1000 rows copied" or "1000 rows sent"
    const match = output.match(/(\d+)\s+rows?\s+(copied|sent|transferred|affected)/i);
    if (match) {
      return parseInt(match[1], 10);
    }
    return 0;
  }
}

export const bcpExecutor = new BcpExecutor();
