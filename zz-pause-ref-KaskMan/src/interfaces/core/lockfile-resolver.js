/**
 * Lockfile Resolver
 * Resolves cached artifacts from a lockfile and verifies checksum integrity.
 */

import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import { Logger } from './logger.js';

class LockfileIntegrityError extends Error {
  constructor(packageName, expectedChecksum, actualChecksum) {
    super(
      `Checksum mismatch for ${packageName}: expected ${expectedChecksum}, actual ${actualChecksum}`
    );
    this.name = 'LockfileIntegrityError';
    this.code = 'LOCKFILE_INTEGRITY_MISMATCH';
    this.packageName = packageName;
    this.expectedChecksum = expectedChecksum;
    this.actualChecksum = actualChecksum;
  }
}

class OfflineArtifactMissingError extends Error {
  constructor(packageName, artifactPath) {
    super(
      `Offline mode cannot resolve ${packageName}: missing cached artifact at ${artifactPath}`
    );
    this.name = 'OfflineArtifactMissingError';
    this.code = 'LOCKFILE_OFFLINE_MISSING_ARTIFACT';
    this.packageName = packageName;
    this.artifactPath = artifactPath;
  }
}

class LockfileResolver {
  constructor(config = {}) {
    this.config = {
      cacheDir: config.cacheDir || path.resolve(process.cwd(), '.cache'),
      offline: config.offline || false,
      fetchArtifact: config.fetchArtifact || null,
      hashAlgorithm: config.hashAlgorithm || 'sha256',
      persistMissingChecksums: config.persistMissingChecksums !== false,
      logger:
        config.logger ||
        new Logger('LockfileResolver', {
          console: false,
        }),
    };
  }

  async readLockfile(lockfilePath) {
    const raw = await fs.readFile(lockfilePath, 'utf8');
    return this.parseLockfile(raw, lockfilePath);
  }

  parseLockfile(raw, lockfilePath = '<inline lockfile>') {
    let parsed;

    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      throw new Error(
        `Failed to parse lockfile at ${lockfilePath}: ${error.message}`
      );
    }

    return this.normalizeLockfile(parsed, lockfilePath);
  }

  normalizeLockfile(lockfile, lockfilePath = '<inline lockfile>') {
    if (Array.isArray(lockfile)) {
      return { version: 1, entries: lockfile };
    }

    if (!lockfile || typeof lockfile !== 'object') {
      throw new Error(
        `Lockfile at ${lockfilePath} must be an object with an entries array`
      );
    }

    const entries = lockfile.entries;
    if (!Array.isArray(entries)) {
      throw new Error(
        `Lockfile at ${lockfilePath} must include an entries array`
      );
    }

    return {
      version: lockfile.version || 1,
      ...lockfile,
      entries: entries.map((entry) => ({ ...entry })),
    };
  }

  async writeLockfile(lockfilePath, lockfile) {
    const normalized = this.normalizeLockfile(lockfile, lockfilePath);

    for (const entry of normalized.entries) {
      if (!entry.checksum) {
        const artifactPath = this.getArtifactPath(entry);
        const checksum = await this.computeChecksum(artifactPath);
        entry.checksum = checksum;
      }
    }

    await fs.writeFile(
      lockfilePath,
      `${JSON.stringify(normalized, null, 2)}\n`
    );
    return normalized;
  }

  async resolveLockfile(lockfileInput, options = {}) {
    const lockfilePath =
      typeof lockfileInput === 'string' ? lockfileInput : options.lockfilePath;
    const lockfile =
      typeof lockfileInput === 'string'
        ? await this.readLockfile(lockfileInput)
        : this.normalizeLockfile(lockfileInput, lockfilePath);

    const resolvedEntries = [];
    let shouldPersist = false;

    for (const entry of lockfile.entries) {
      const artifactPath = await this.resolveArtifact(entry, options);
      const actualChecksum = await this.computeChecksum(artifactPath);
      const packageName = this.getPackageName(entry);
      const expectedChecksum = entry.checksum || entry.hash || entry.integrity;

      if (!expectedChecksum) {
        entry.checksum = actualChecksum;
        shouldPersist = true;
      } else if (expectedChecksum !== actualChecksum) {
        throw new LockfileIntegrityError(
          packageName,
          expectedChecksum,
          actualChecksum
        );
      }

      resolvedEntries.push({
        ...entry,
        checksum: entry.checksum || actualChecksum,
        artifactPath,
        resolvedPath: artifactPath,
      });
    }

    const resolvedLockfile = {
      ...lockfile,
      entries: resolvedEntries,
    };

    if (
      shouldPersist &&
      this.config.persistMissingChecksums &&
      lockfilePath &&
      typeof lockfileInput === 'string'
    ) {
      await this.writeLockfile(lockfilePath, resolvedLockfile);
    }

    return resolvedLockfile;
  }

  async resolveArtifact(entry, options = {}) {
    const artifactPath = this.getArtifactPath(entry, options);
    const packageName = this.getPackageName(entry);

    if (await this.pathExists(artifactPath)) {
      return artifactPath;
    }

    const offline = options.offline ?? this.config.offline;
    if (offline) {
      throw new OfflineArtifactMissingError(packageName, artifactPath);
    }

    const fetchArtifact = options.fetchArtifact || this.config.fetchArtifact;
    if (typeof fetchArtifact !== 'function') {
      throw new Error(
        `Cannot resolve ${packageName}: artifact missing at ${artifactPath} and no fetchArtifact handler was provided`
      );
    }

    const fetchedArtifact = await fetchArtifact(entry, artifactPath);
    const resolvedPath =
      typeof fetchedArtifact === 'string'
        ? fetchedArtifact
        : fetchedArtifact?.artifactPath ||
          fetchedArtifact?.path ||
          artifactPath;

    if (!(await this.pathExists(resolvedPath))) {
      throw new Error(
        `Fetch handler did not materialize ${packageName} at ${resolvedPath}`
      );
    }

    return resolvedPath;
  }

  async computeChecksum(filePath) {
    const buffer = await fs.readFile(filePath);
    return createHash(this.config.hashAlgorithm).update(buffer).digest('hex');
  }

  getPackageName(entry) {
    return entry.name || entry.packageName || entry.id || 'unknown-package';
  }

  getArtifactPath(entry, options = {}) {
    if (entry.artifactPath) {
      return path.isAbsolute(entry.artifactPath)
        ? entry.artifactPath
        : path.resolve(
            options.cacheDir || this.config.cacheDir,
            entry.artifactPath
          );
    }

    const packageName = this.getPackageName(entry);
    const safeName = packageName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const version = entry.version || 'latest';
    return path.resolve(
      options.cacheDir || this.config.cacheDir,
      `${safeName}-${version}.artifact`
    );
  }

  async pathExists(filePath) {
    try {
      await fs.access(filePath);
      return true;
    } catch (error) {
      if (error.code === 'ENOENT') {
        return false;
      }
      throw error;
    }
  }
}

export {
  LockfileResolver,
  LockfileIntegrityError,
  OfflineArtifactMissingError,
};
