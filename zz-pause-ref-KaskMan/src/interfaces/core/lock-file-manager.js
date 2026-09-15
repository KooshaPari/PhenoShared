/**
 * Lock File Manager
 *
 * Handles reading, writing, and verifying dependency lock files.
 * Provides:
 *  - SHA-256 checksum recording on write
 *  - Integrity verification on install/resolve (fails loudly on mismatch)
 *  - Offline mode: resolve purely from local cache, error clearly when absent
 */

import { createHash } from 'crypto';
import { promises as fs, createReadStream } from 'fs';
import path from 'path';
import { Logger } from './logger.js';

// ─── Errors ────────────────────────────────────────────────────────────────

/**
 * Thrown when the on-disk artifact checksum does not match the lock entry.
 */
class ChecksumMismatchError extends Error {
  constructor(packageName, expected, actual) {
    super(
      `Checksum mismatch for "${packageName}": expected ${expected} but got ${actual}. ` +
        'The artifact may have been tampered with or corrupted. Aborting install.'
    );
    this.name = 'ChecksumMismatchError';
    this.packageName = packageName;
    this.expected = expected;
    this.actual = actual;
  }
}

/**
 * Thrown in offline mode when a required artifact is not present in local cache.
 */
class OfflineCacheMissError extends Error {
  constructor(packageName, cachePath) {
    super(
      `Offline mode: artifact for "${packageName}" not found in local cache at "${cachePath}". ` +
        'Run without --offline to fetch it, or add it to the cache manually.'
    );
    this.name = 'OfflineCacheMissError';
    this.packageName = packageName;
    this.cachePath = cachePath;
  }
}

// ─── Helpers ───────────────────────────────────────────────────────────────

/**
 * Compute SHA-256 of a file stream and return the hex digest.
 * @param {string} filePath absolute path to file
 * @returns {Promise<string>} hex digest
 */
async function hashFile(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

/**
 * Compute SHA-256 of a Buffer / string and return the hex digest.
 * @param {Buffer|string} data
 * @returns {string} hex digest
 */
function hashBuffer(data) {
  return createHash('sha256').update(data).digest('hex');
}

// ─── LockEntry schema ──────────────────────────────────────────────────────
//
// {
//   name:      string   — package name
//   version:   string   — resolved version
//   resolved:  string   — URL or local path used to fetch the artifact
//   integrity: string   — "sha256-<hex>" (written on lock-write; verified on install)
//   cachePath: string   — relative path inside cacheDir
// }

// ─── LockFileManager ───────────────────────────────────────────────────────

class LockFileManager {
  /**
   * @param {object} options
   * @param {string} [options.lockFilePath]  path to the JSON lock file
   * @param {string} [options.cacheDir]      directory where artifacts are stored locally
   * @param {boolean} [options.offline]      when true, never fetch; error if artifact absent
   */
  constructor(options = {}) {
    this.lockFilePath = options.lockFilePath || './kask.lock';
    this.cacheDir = options.cacheDir || './.kask-cache';
    this.offline = options.offline || false;

    this.logger = new Logger('LockFileManager');
    /** @type {Map<string, object>} */
    this._entries = new Map();
    this._loaded = false;
  }

  // ── I/O ──────────────────────────────────────────────────────────────────

  /** Load entries from disk. Idempotent – safe to call multiple times. */
  async load() {
    try {
      const raw = await fs.readFile(this.lockFilePath, 'utf8');
      const parsed = JSON.parse(raw);
      this._entries = new Map(
        Object.entries(parsed.packages || {})
      );
      this._loaded = true;
      this.logger.info(
        `Loaded lock file from ${this.lockFilePath} (${this._entries.size} entries)`
      );
    } catch (err) {
      if (err.code === 'ENOENT') {
        this._entries = new Map();
        this._loaded = true;
        this.logger.info('No lock file found; starting fresh');
      } else {
        throw err;
      }
    }
  }

  /**
   * Persist current entries to disk.
   * Computes/updates integrity fields for any entry that lacks one.
   */
  async save() {
    await fs.mkdir(path.dirname(this.lockFilePath), { recursive: true });

    const packages = {};
    for (const [key, entry] of this._entries) {
      // Backfill integrity if missing (e.g. entries added programmatically)
      if (!entry.integrity && entry.cachePath) {
        const abs = path.resolve(this.cacheDir, entry.cachePath);
        const exists = await fs
          .access(abs)
          .then(() => true)
          .catch(() => false);
        if (exists) {
          const hex = await hashFile(abs);
          entry.integrity = `sha256-${hex}`;
        }
      }
      packages[key] = entry;
    }

    await fs.writeFile(
      this.lockFilePath,
      JSON.stringify({ lockfileVersion: 1, packages }, null, 2)
    );
    this.logger.info(`Saved lock file to ${this.lockFilePath}`);
  }

  // ── Entry management ──────────────────────────────────────────────────────

  /**
   * Add or update an entry in the lock file.
   * If artifactData (Buffer) is provided the checksum is computed and the
   * artifact is written to cacheDir so the lock is immediately verifiable.
   *
   * @param {string}        name
   * @param {string}        version
   * @param {string}        resolved  URL or path
   * @param {Buffer|null}   [artifactData]  raw bytes of the artifact
   * @returns {object} the lock entry
   */
  async addEntry(name, version, resolved, artifactData = null) {
    const key = `${name}@${version}`;
    const cachePath = `${name.replace(/\//g, '__')}-${version}.artifact`;
    const absCache = path.resolve(this.cacheDir, cachePath);

    let integrity = null;

    if (artifactData) {
      await fs.mkdir(this.cacheDir, { recursive: true });
      await fs.writeFile(absCache, artifactData);
      integrity = `sha256-${hashBuffer(artifactData)}`;
    }

    const entry = { name, version, resolved, cachePath, integrity };
    this._entries.set(key, entry);
    return entry;
  }

  /** Return a single entry by name@version key, or undefined. */
  getEntry(name, version) {
    return this._entries.get(`${name}@${version}`);
  }

  /** Return all entries as an array. */
  allEntries() {
    return Array.from(this._entries.values());
  }

  // ── Core operations ──────────────────────────────────────────────────────

  /**
   * Verify every lock entry whose artifact exists in cacheDir.
   * Throws ChecksumMismatchError on the first mismatch.
   *
   * @returns {Promise<{ verified: number; skipped: number }>}
   */
  async verifyAll() {
    let verified = 0;
    let skipped = 0;

    for (const entry of this._entries.values()) {
      const result = await this._verifyEntry(entry);
      if (result === 'verified') verified++;
      else skipped++;
    }

    this.logger.info(
      `Integrity check: ${verified} verified, ${skipped} skipped (no cached artifact)`
    );
    return { verified, skipped };
  }

  /**
   * Resolve/install a single package from the lock file.
   *
   * Online mode  – verify checksum if cached; caller is responsible for
   *                fetching when not cached (this module only handles integrity).
   * Offline mode – requires the artifact to already be in cacheDir; errors if absent.
   *
   * @param {string} name
   * @param {string} version
   * @returns {Promise<{ name, version, cachePath, integrity }>}
   */
  async resolvePackage(name, version) {
    const key = `${name}@${version}`;
    const entry = this._entries.get(key);

    if (!entry) {
      throw new Error(
        `Lock entry not found for "${key}". Run a full install first to regenerate the lock file.`
      );
    }

    const absCache = path.resolve(this.cacheDir, entry.cachePath);
    const cached = await fs
      .access(absCache)
      .then(() => true)
      .catch(() => false);

    if (!cached) {
      if (this.offline) {
        throw new OfflineCacheMissError(name, absCache);
      }
      // Not cached, not offline → caller can fetch; nothing to verify yet
      this.logger.info(
        `${key}: not in local cache, skipping integrity check (will verify after fetch)`
      );
      return { ...entry, cacheHit: false };
    }

    // Artifact is present – always verify
    await this._verifyEntry(entry);
    return { ...entry, cacheHit: true };
  }

  /**
   * Write artifact bytes to cache and record (or update) the lock entry.
   * Use this after fetching a remote artifact so it becomes verifiable.
   *
   * @param {string} name
   * @param {string} version
   * @param {Buffer} data
   */
  async storeArtifact(name, version, data) {
    const entry = this._entries.get(`${name}@${version}`);
    if (!entry) {
      throw new Error(`No lock entry for "${name}@${version}" to store artifact against`);
    }

    await fs.mkdir(this.cacheDir, { recursive: true });
    const absCache = path.resolve(this.cacheDir, entry.cachePath);
    await fs.writeFile(absCache, data);

    const hex = hashBuffer(data);
    const newIntegrity = `sha256-${hex}`;

    if (entry.integrity && entry.integrity !== newIntegrity) {
      // Artifact from network doesn't match what the lock expects
      throw new ChecksumMismatchError(name, entry.integrity, newIntegrity);
    }

    entry.integrity = newIntegrity;
    this.logger.info(`Stored artifact for ${name}@${version} (${newIntegrity})`);
  }

  // ── Private helpers ──────────────────────────────────────────────────────

  /**
   * Verify a single entry. Throws ChecksumMismatchError on mismatch.
   * Returns 'verified' | 'skipped'.
   */
  async _verifyEntry(entry) {
    if (!entry.integrity) {
      this.logger.warn(
        `${entry.name}@${entry.version}: no integrity field recorded – skipping verification`
      );
      return 'skipped';
    }

    const absCache = path.resolve(this.cacheDir, entry.cachePath);
    const exists = await fs
      .access(absCache)
      .then(() => true)
      .catch(() => false);

    if (!exists) {
      return 'skipped';
    }

    const actualHex = await hashFile(absCache);
    const actual = `sha256-${actualHex}`;

    if (actual !== entry.integrity) {
      throw new ChecksumMismatchError(entry.name, entry.integrity, actual);
    }

    this.logger.info(
      `${entry.name}@${entry.version}: integrity OK (${entry.integrity})`
    );
    return 'verified';
  }
}

export {
  LockFileManager,
  ChecksumMismatchError,
  OfflineCacheMissError,
  hashFile,
  hashBuffer,
};
