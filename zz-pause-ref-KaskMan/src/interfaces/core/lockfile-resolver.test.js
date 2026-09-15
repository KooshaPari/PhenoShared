/**
 * Tests for LockfileResolver
 */

import { jest } from '@jest/globals';
import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { LockfileResolver } from './lockfile-resolver.js';

describe('LockfileResolver', () => {
  let tempRoot;
  let cacheDir;
  let lockfilePath;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'kaskman-lockfile-'));
    cacheDir = path.join(tempRoot, 'cache');
    lockfilePath = path.join(tempRoot, 'lockfile.json');

    await fs.mkdir(cacheDir, { recursive: true });
  });

  afterEach(async () => {
    jest.clearAllMocks();
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  function checksumFor(content) {
    return createHash('sha256').update(content).digest('hex');
  }

  async function writeArtifact(fileName, content) {
    const artifactPath = path.join(cacheDir, fileName);
    await fs.writeFile(artifactPath, content);
    return artifactPath;
  }

  it('computes a checksum when writing a lockfile entry without one', async () => {
    const artifactPath = await writeArtifact('alpha.artifact', 'alpha-content');
    const resolver = new LockfileResolver({ cacheDir });

    const lockfile = {
      version: 1,
      entries: [
        {
          name: 'alpha',
          version: '1.0.0',
          artifactPath: path.basename(artifactPath),
        },
      ],
    };

    const written = await resolver.writeLockfile(lockfilePath, lockfile);
    const stored = JSON.parse(await fs.readFile(lockfilePath, 'utf8'));

    expect(written.entries[0].checksum).toBe(checksumFor('alpha-content'));
    expect(stored.entries[0].checksum).toBe(checksumFor('alpha-content'));
  });

  it('resolves a lockfile when the checksum matches the cached artifact', async () => {
    const artifactPath = await writeArtifact('bravo.artifact', 'bravo-content');
    const checksum = checksumFor('bravo-content');
    await fs.writeFile(
      lockfilePath,
      JSON.stringify(
        {
          version: 1,
          entries: [
            {
              name: 'bravo',
              version: '2.0.0',
              artifactPath: path.basename(artifactPath),
              checksum,
            },
          ],
        },
        null,
        2
      )
    );

    const resolver = new LockfileResolver({ cacheDir });
    const resolved = await resolver.resolveLockfile(lockfilePath);

    expect(resolved.entries).toHaveLength(1);
    expect(resolved.entries[0].checksum).toBe(checksum);
    expect(resolved.entries[0].resolvedPath).toBe(artifactPath);
  });

  it('rejects a tampered artifact with a descriptive checksum mismatch error', async () => {
    const artifactPath = await writeArtifact(
      'charlie.artifact',
      'original-content'
    );
    const checksum = checksumFor('original-content');
    await fs.writeFile(artifactPath, 'tampered-content');
    await fs.writeFile(
      lockfilePath,
      JSON.stringify(
        {
          version: 1,
          entries: [
            {
              name: 'charlie',
              version: '3.0.0',
              artifactPath: path.basename(artifactPath),
              checksum,
            },
          ],
        },
        null,
        2
      )
    );

    const resolver = new LockfileResolver({ cacheDir });

    await expect(resolver.resolveLockfile(lockfilePath)).rejects.toMatchObject({
      name: 'LockfileIntegrityError',
      code: 'LOCKFILE_INTEGRITY_MISMATCH',
      packageName: 'charlie',
    });

    await expect(resolver.resolveLockfile(lockfilePath)).rejects.toThrow(
      'Checksum mismatch for charlie: expected'
    );
  });

  it('resolves a fully cached lockfile in offline mode', async () => {
    const firstArtifact = await writeArtifact(
      'delta.artifact',
      'delta-content'
    );
    const secondArtifact = await writeArtifact('echo.artifact', 'echo-content');
    const resolver = new LockfileResolver({ cacheDir, offline: true });

    const lockfile = {
      version: 1,
      entries: [
        {
          name: 'delta',
          version: '4.0.0',
          artifactPath: path.basename(firstArtifact),
          checksum: checksumFor('delta-content'),
        },
        {
          name: 'echo',
          version: '5.0.0',
          artifactPath: path.basename(secondArtifact),
          checksum: checksumFor('echo-content'),
        },
      ],
    };

    await fs.writeFile(lockfilePath, JSON.stringify(lockfile, null, 2));
    const resolved = await resolver.resolveLockfile(lockfilePath);

    expect(resolved.entries).toHaveLength(2);
    expect(resolved.entries[0].resolvedPath).toBe(firstArtifact);
    expect(resolved.entries[1].resolvedPath).toBe(secondArtifact);
  });

  it('fails clearly in offline mode when a cached artifact is missing', async () => {
    const resolver = new LockfileResolver({ cacheDir, offline: true });
    const lockfile = {
      version: 1,
      entries: [
        {
          name: 'foxtrot',
          version: '6.0.0',
          artifactPath: 'foxtrot.artifact',
          checksum: checksumFor('foxtrot-content'),
        },
      ],
    };

    await fs.writeFile(lockfilePath, JSON.stringify(lockfile, null, 2));

    await expect(resolver.resolveLockfile(lockfilePath)).rejects.toMatchObject({
      name: 'OfflineArtifactMissingError',
      code: 'LOCKFILE_OFFLINE_MISSING_ARTIFACT',
      packageName: 'foxtrot',
    });

    await expect(resolver.resolveLockfile(lockfilePath)).rejects.toThrow(
      'Offline mode cannot resolve foxtrot'
    );
  });
});
