/**
 * MCP Resources for connection profiles
 */

import { Resource } from '@modelcontextprotocol/sdk/types.js';
import { ConnectionProfile } from './types.js';
import { logger } from './logger.js';

export class ResourceManager {
  private profiles: Map<string, ConnectionProfile>;

  constructor() {
    this.profiles = new Map();
    this.loadFromEnvironment();
  }

  /**
   * Load connection profiles from environment variables
   * Format: MSSQL_PROFILE_<NAME>_SERVER, MSSQL_PROFILE_<NAME>_DATABASE, etc.
   */
  private loadFromEnvironment(): void {
    const profileNames = new Set<string>();

    // Find all profile names from environment variables
    for (const key of Object.keys(process.env)) {
      const match = key.match(/^MSSQL_PROFILE_([A-Z0-9_]+)_/);
      if (match) {
        profileNames.add(match[1]);
      }
    }

    // Load each profile
    for (const name of profileNames) {
      const prefix = `MSSQL_PROFILE_${name}_`;
      const server = process.env[`${prefix}SERVER`];

      if (server) {
        const profile: ConnectionProfile = {
          name: name.toLowerCase().replace(/_/g, '-'),
          server,
          database: process.env[`${prefix}DATABASE`],
          username: process.env[`${prefix}USERNAME`],
          port: process.env[`${prefix}PORT`] ? parseInt(process.env[`${prefix}PORT`]!) : undefined,
          trustServerCertificate: process.env[`${prefix}TRUST_CERT`] === 'true',
          description: process.env[`${prefix}DESCRIPTION`],
        };

        this.profiles.set(profile.name, profile);

        logger.info('Loaded connection profile from environment', {
          name: profile.name,
          server: profile.server,
          database: profile.database,
        });
      }
    }
  }

  /**
   * Add a connection profile
   */
  addProfile(profile: ConnectionProfile): void {
    this.profiles.set(profile.name, profile);
    logger.info('Added connection profile', { name: profile.name });
  }

  /**
   * Get a connection profile by name
   */
  getProfile(name: string): ConnectionProfile | undefined {
    return this.profiles.get(name);
  }

  /**
   * List all connection profiles
   */
  listProfiles(): ConnectionProfile[] {
    return Array.from(this.profiles.values());
  }

  /**
   * Remove a connection profile
   */
  removeProfile(name: string): boolean {
    const removed = this.profiles.delete(name);
    if (removed) {
      logger.info('Removed connection profile', { name });
    }
    return removed;
  }

  /**
   * Get MCP resources for all profiles
   */
  getResources(): Resource[] {
    const resources: Resource[] = [];

    for (const profile of this.profiles.values()) {
      resources.push({
        uri: `mssql://connection/${profile.name}`,
        name: `Connection: ${profile.name}`,
        description: profile.description || `SQL Server connection to ${profile.server}`,
        mimeType: 'application/json',
      });
    }

    return resources;
  }

  /**
   * Read a resource by URI
   */
  async readResource(uri: string): Promise<{ contents: Array<{ uri: string; mimeType?: string; text: string }> }> {
    const match = uri.match(/^mssql:\/\/connection\/(.+)$/);

    if (!match) {
      throw new Error(`Invalid resource URI: ${uri}`);
    }

    const profileName = match[1];
    const profile = this.profiles.get(profileName);

    if (!profile) {
      throw new Error(`Connection profile not found: ${profileName}`);
    }

    // Return profile as JSON (without password for security)
    const safeProfile = {
      name: profile.name,
      server: profile.server,
      database: profile.database,
      username: profile.username,
      port: profile.port,
      trustServerCertificate: profile.trustServerCertificate,
      description: profile.description,
    };

    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(safeProfile, null, 2),
        },
      ],
    };
  }
}

export const resourceManager = new ResourceManager();
