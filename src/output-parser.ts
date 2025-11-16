/**
 * Parse sqlcmd output into structured JSON format
 */

import { QueryResult } from './types.js';
import { logger } from './logger.js';

export class OutputParser {
  /**
   * Parse sqlcmd pipe-delimited output into structured JSON
   */
  static parseQueryResult(output: string, columnSeparator: string = '|'): QueryResult {
    const lines = output
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0);

    if (lines.length === 0) {
      return {
        columns: [],
        rows: [],
        rowCount: 0,
      };
    }

    // Parse columns from first line
    const columns = lines[0]
      .split(columnSeparator)
      .map(col => col.trim())
      .filter(col => col.length > 0);

    if (columns.length === 0) {
      logger.warn('No columns found in query output');
      return {
        columns: [],
        rows: [],
        rowCount: 0,
      };
    }

    // Parse data rows
    const rows: Array<Record<string, any>> = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];

      // Skip separator lines (dashes)
      if (line.match(/^-+$/)) {
        continue;
      }

      const values = line
        .split(columnSeparator)
        .map(val => val.trim());

      // Skip lines that don't have the right number of columns
      if (values.length !== columns.length) {
        logger.debug('Skipping line with mismatched column count', {
          expected: columns.length,
          actual: values.length,
          line,
        });
        continue;
      }

      // Create row object
      const row: Record<string, any> = {};
      for (let j = 0; j < columns.length; j++) {
        row[columns[j]] = this.parseValue(values[j]);
      }

      rows.push(row);
    }

    logger.debug('Parsed query result', {
      columns: columns.length,
      rows: rows.length,
    });

    return {
      columns,
      rows,
      rowCount: rows.length,
    };
  }

  /**
   * Parse a value and attempt to convert to appropriate type
   */
  private static parseValue(value: string): any {
    // Handle NULL
    if (value === 'NULL' || value === '') {
      return null;
    }

    // Try to parse as number
    if (/^-?\d+$/.test(value)) {
      return parseInt(value, 10);
    }

    if (/^-?\d+\.\d+$/.test(value)) {
      return parseFloat(value);
    }

    // Try to parse as boolean
    if (value.toLowerCase() === 'true') {
      return true;
    }
    if (value.toLowerCase() === 'false') {
      return false;
    }

    // Return as string
    return value;
  }

  /**
   * Parse simple list output (single column, no header)
   */
  static parseList(output: string): string[] {
    return output
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0 && !line.match(/^-+$/));
  }

  /**
   * Parse table list with schema
   */
  static parseTableList(output: string): Array<{ schema: string; table: string; fullName: string }> {
    const lines = this.parseList(output);
    const tables: Array<{ schema: string; table: string; fullName: string }> = [];

    for (const line of lines) {
      if (line.includes('.')) {
        const [schema, table] = line.split('.');
        tables.push({
          schema: schema.trim(),
          table: table.trim(),
          fullName: line,
        });
      } else {
        tables.push({
          schema: 'dbo',
          table: line.trim(),
          fullName: `dbo.${line}`,
        });
      }
    }

    return tables;
  }

  /**
   * Format query result as readable text
   */
  static formatAsText(result: QueryResult): string {
    if (result.rows.length === 0) {
      return 'No rows returned';
    }

    const lines: string[] = [];

    // Header
    lines.push(result.columns.join(' | '));
    lines.push(result.columns.map(col => '-'.repeat(col.length)).join('-+-'));

    // Rows
    for (const row of result.rows) {
      const values = result.columns.map(col => {
        const value = row[col];
        return value === null ? 'NULL' : String(value);
      });
      lines.push(values.join(' | '));
    }

    // Footer
    lines.push('');
    lines.push(`(${result.rowCount} row${result.rowCount !== 1 ? 's' : ''} returned)`);

    return lines.join('\n');
  }

  /**
   * Format query result as JSON string
   */
  static formatAsJson(result: QueryResult): string {
    return JSON.stringify(result, null, 2);
  }
}
