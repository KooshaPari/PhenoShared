/**
 * Tests for LockFileManager – integrity checking + offline mode
 */

import { jest } from '@jest/globals';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';
import {
  LockFileManager,
  ChecksumMismatchError,
  OfflineCacheMissError,
  hashBuffer,
} from './lock-file-manager.js';

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Create a temporary directory and return its path. */
async function makeTmp() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'kask-test-'));
}

/** Build a LockFileManager pointed at a temp dir. */
async function makeLFM(opts = {}) {
  const dir = opts.dir || (await makeTmp());
  const lm = new LockFileManager({
    lockFilePath: path.join(dir, 'kask.lock'),
    cacheDir: path.join(dir, 'cache'),
    ...opts,
  });
  await lm.load();
  return { lm, dir };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('LockFileManager', () => {
  // Directories to clean up after the suite
  const tmpDirs = [];
  afterAll(async () => {
    for (const d of tmpDirs) {
      await fs.rm(d, { recursive: true, force: true }).catch(() => {});
    }
  });

  async function tmp(opts = {}) {
    const dir = await makeTmp();
    tmpDirs.push(dir);
    return makeLFM({ dir, ...opts });
  }

  // ── Construction / load ───────────────────────────────────────────────────

  describe('construction and load', () => {
    it('initialises with empty entries when no lock file exists', async () => {
      const { lm } = await tmp();
      expect(lm.allEntries()).toHaveLength(0);
    });

    it('loads entries from an existing lock file', async () => {
      const { lm, dir } = await tmp();
      await lm.addEntry('lodash', '4.17.21', 'https://example.com/lodash.tgz', Buffer.from('fake-content'));
      await lm.save();

      const lm2 = new LockFileManager({
        lockFilePath: path.join(dir, 'kask.lock'),
        cacheDir: path.join(dir, 'cache'),
      });
      await lm2.load();
      expect(lm2.allEntries()).toHaveLength(1);
      expect(lm2.getEntry('lodash', '4.17.21')).toBeDefined();
    });
  });

  // ── addEntry / save / getEntry ────────────────────────────────────────────

  describe('addEntry', () => {
    it('stores integrity hash when artifactData is provided', async () => {
      const { lm } = await tmp();
      const data = Buffer.from('hello-world');
      await lm.addEntry('mylib', '1.0.0', 'https://example.com/mylib.tgz', data);
      const entry = lm.getEntry('mylib', '1.0.0');
      expect(entry.integrity).toMatch(/^sha256-/);
    });

    it('stores null integrity when no artifactData is provided', async () => {
      const { lm } = await tmp();
      await lm.addEntry('mylib', '1.0.0', 'https://example.com/mylib.tgz');
      const entry = lm.getEntry('mylib', '1.0.0');
      expect(entry.integrity).toBeNull();
    });
  });

  // ── Checksum passes ───────────────────────────────────────────────────────

  describe('checksum verification – matching checksum passes', () => {
    it('verifyAll resolves cleanly when checksums match', async () => {
      const { lm } = await tmp();
      const data = Buffer.from('artifact-bytes');
      await lm.addEntry('pkg-a', '2.0.0', 'https://example.com/pkg-a.tgz', data);

      await expect(lm.verifyAll()).resolves.toEqual({ verified: 1, skipped: 0 });
    });

    it('resolvePackage returns cacheHit:true and does not throw when checksum matches', async () => {
      const { lm } = await tmp();
      const data = Buffer.from('valid-artifact');
      await lm.addEntry('pkg-b', '3.1.0', 'https://example.com/pkg-b.tgz', data);

      const result = await lm.resolvePackage('pkg-b', '3.1.0');
      expect(result.cacheHit).toBe(true);
    });
  });

  // ── Tampered checksum rejected ────────────────────────────────────────────

  describe('checksum verification – tampered checksum rejected', () => {
    it('verifyAll throws ChecksumMismatchError naming the package + hashes', async () => {
      const { lm, dir } = await tmp();
      const originalData = Buffer.from('original-bytes');
      await lm.addEntry('evil-pkg', '1.0.0', 'https://example.com/evil.tgz', originalData);
      await lm.save();

      // Tamper with the cached artifact
      const absCache = path.join(dir, 'cache', 'evil-pkg-1.0.0.artifact');
      await fs.writeFile(absCache, Buffer.from('tampered-bytes'));

      await expect(lm.verifyAll()).rejects.toThrow(ChecksumMismatchError);
    });

    it('ChecksumMismatchError message names the package, expected and actual hashes', async () => {
      const { lm, dir } = await tmp();
      await lm.addEntry('bad-pkg', '0.1.0', 'https://example.com/bad.tgz', Buffer.from('good'));
      await lm.save();

      const absCache = path.join(dir, 'cache', 'bad-pkg-0.1.0.artifact');
      await fs.writeFile(absCache, Buffer.from('evil'));

      let caught;
      try {
        await lm.verifyAll();
      } catch (e) {
        caught = e;
      }

      expect(caught).toBeInstanceOf(ChecksumMismatchError);
      expect(caught.packageName).toBe('bad-pkg');
      expect(caught.expected).toMatch(/^sha256-/);
      expect(caught.actual).toMatch(/^sha256-/);
      expect(caught.expected).not.toBe(caught.actual);
      expect(caught.message).toContain('bad-pkg');
      expect(caught.message).toContain(caught.expected);
      expect(caught.message).toContain(caught.actual);
    });

    it('storeArtifact throws ChecksumMismatchError when network bytes differ from lock', async () => {
      const { lm } = await tmp();
      // Record lock entry with known good data
      const goodData = Buffer.from('good-artifact');
      await lm.addEntry('net-pkg', '1.0.0', 'https://example.com/net.tgz', goodData);

      // Simulate a corrupted/mismatched response from the network
      const badData = Buffer.from('totally-different');
      await expect(lm.storeArtifact('net-pkg', '1.0.0', badData)).rejects.toThrow(
        ChecksumMismatchError
      );
    });
  });

  // ── Offline mode – fully cached set resolves ──────────────────────────────

  describe('offline mode – fully cached set resolves', () => {
    it('resolvePackage succeeds offline when artifact is cached', async () => {
      const { lm } = await tmp({ offline: true });
      const data = Buffer.from('cached-content');
      await lm.addEntry('offline-pkg', '1.0.0', 'https://example.com/offline.tgz', data);

      const result = await lm.resolvePackage('offline-pkg', '1.0.0');
      expect(result.cacheHit).toBe(true);
      expect(result.name).toBe('offline-pkg');
    });

    it('verifyAll passes offline when all artifacts are present and correct', async () => {
      const { lm } = await tmp({ offline: true });
      const pkgs = [
        ['alpha', '1.0.0', Buffer.from('alpha-bytes')],
        ['beta', '2.1.3', Buffer.from('beta-bytes')],
        ['gamma', '0.9.0', Buffer.from('gamma-bytes')],
      ];
      for (const [name, ver, data] of pkgs) {
        await lm.addEntry(name, ver, `https://example.com/${name}.tgz`, data);
      }

      await expect(lm.verifyAll()).resolves.toEqual({ verified: 3, skipped: 0 });
    });
  });

  // ── Offline mode – missing artifact errors clearly ────────────────────────

  describe('offline mode – missing artifact errors clearly', () => {
    it('resolvePackage throws OfflineCacheMissError when artifact absent', async () => {
      const { lm } = await tmp({ offline: true });
      // Add entry WITHOUT writing artifact to cache
      await lm.addEntry('missing-pkg', '1.0.0', 'https://example.com/miss.tgz');

      await expect(lm.resolvePackage('missing-pkg', '1.0.0')).rejects.toThrow(
        OfflineCacheMissError
      );
    });

    it('OfflineCacheMissError message names the package and expected cache path', async () => {
      const { lm, dir } = await tmp({ offline: true });
      await lm.addEntry('absent-pkg', '3.0.0', 'https://example.com/absent.tgz');

      let caught;
      try {
        await lm.resolvePackage('absent-pkg', '3.0.0');
      } catch (e) {
        caught = e;
      }

      expect(caught).toBeInstanceOf(OfflineCacheMissError);
      expect(caught.packageName).toBe('absent-pkg');
      expect(caught.cachePath).toContain('absent-pkg');
      expect(caught.message).toContain('absent-pkg');
      expect(caught.message).toContain('offline');
    });

    it('online mode does NOT throw when artifact is absent from cache', async () => {
      const { lm } = await tmp({ offline: false });
      await lm.addEntry('fetch-me', '2.0.0', 'https://example.com/fetch.tgz');

      // Should not throw; returns cacheHit:false indicating caller should fetch
      const result = await lm.resolvePackage('fetch-me', '2.0.0');
      expect(result.cacheHit).toBe(false);
    });
  });

  // ── hashBuffer utility ────────────────────────────────────────────────────

  describe('hashBuffer', () => {
    it('produces consistent sha256 hex for the same input', () => {
      const a = hashBuffer(Buffer.from('deterministic'));
      const b = hashBuffer(Buffer.from('deterministic'));
      expect(a).toBe(b);
      expect(a).toHaveLength(64); // SHA-256 hex is always 64 chars
    });

    it('produces different hashes for different inputs', () => {
      const a = hashBuffer(Buffer.from('foo'));
      const b = hashBuffer(Buffer.from('bar'));
      expect(a).not.toBe(b);
    });
  });

  // ── Edge cases ────────────────────────────────────────────────────────────

  describe('edge cases', () => {
    it('resolvePackage throws informative error for unknown package', async () => {
      const { lm } = await tmp();
      await expect(lm.resolvePackage('ghost', '9.9.9')).rejects.toThrow(
        'Lock entry not found for "ghost@9.9.9"'
      );
    });

    it('verifyAll skips entries with no cached artifact gracefully', async () => {
      const { lm } = await tmp();
      // Entry with no data and no cached file
      await lm.addEntry('no-cache', '1.0.0', 'https://example.com/nc.tgz');
      await expect(lm.verifyAll()).resolves.toEqual({ verified: 0, skipped: 1 });
    });

    it('save backfills integrity for entries added without data when artifact file exists', async () => {
      const { lm, dir } = await tmp();
      await lm.addEntry('backfill-pkg', '1.0.0', 'https://example.com/bf.tgz');
      // Manually drop an artifact into the cache dir
      const cacheDir = path.join(dir, 'cache');
      await fs.mkdir(cacheDir, { recursive: true });
      const artifactPath = path.join(cacheDir, 'backfill-pkg-1.0.0.artifact');
      await fs.writeFile(artifactPath, Buffer.from('backfill-content'));

      await lm.save();

      // Reload and check integrity was stored
      const lm2 = new LockFileManager({
        lockFilePath: path.join(dir, 'kask.lock'),
        cacheDir,
      });
      await lm2.load();
      const entry = lm2.getEntry('backfill-pkg', '1.0.0');
      expect(entry.integrity).toMatch(/^sha256-/);
    });
  });
});
