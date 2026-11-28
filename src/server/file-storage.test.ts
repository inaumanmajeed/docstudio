import { mkdtemp, readdir, rm, symlink, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createFileStorage } from './file-storage.js';
import { describeStorageConformance } from './storage-conformance.fixture.js';

async function temporary(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'docstudio-storage-'));
}

describeStorageConformance('file storage', async (limits) => {
  const directory = await temporary();
  const options = limits === undefined ? { directory } : { directory, limits };
  return {
    storage: await createFileStorage(options),
    reopen: () => createFileStorage(options),
    cleanup: () => rm(directory, { recursive: true, force: true }),
  };
});

const DOC = { schemaVersion: '1.0.0', body: [] };

describe('file storage safety', () => {
  it('keeps the previous value when a write fails and leaves no temporary files', async () => {
    const directory = await temporary();
    try {
      let fail = false;
      const storage = await createFileStorage({
        directory,
        operations: {
          rename: (from, to) =>
            fail
              ? Promise.reject(new Error('disk full'))
              : import('node:fs/promises').then((fs) => fs.rename(from, to)),
        },
      });
      await storage.templates.save('a', DOC, 0);
      fail = true;
      const result = await storage.templates.save('a', { ...DOC, name: 'new' }, 1);
      expect(result).toMatchObject({ ok: false, code: 'IO_ERROR' });
      if (!result.ok) expect(result.message).not.toContain(directory);
      fail = false;
      const got = await storage.templates.get('a');
      expect(got.ok && got.value.revision).toBe(1);
      expect(got.ok && got.value.template).toEqual(DOC);
      expect(await readdir(join(directory, 'templates'))).toEqual(['a.json']);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('serializes concurrent saves so exactly one wins', async () => {
    const directory = await temporary();
    try {
      const storage = await createFileStorage({ directory });
      const results = await Promise.all(
        Array.from({ length: 8 }, () => storage.templates.save('race', DOC, 0)),
      );
      expect(results.filter((entry) => entry.ok)).toHaveLength(1);
      expect(results.filter((entry) => !entry.ok && entry.code === 'CONFLICT')).toHaveLength(7);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('reports damaged files without leaking paths and ignores foreign files', async () => {
    const directory = await temporary();
    try {
      const storage = await createFileStorage({ directory });
      await writeFile(join(directory, 'templates', 'bad.json'), '{not json');
      await writeFile(join(directory, 'templates', 'notes.txt'), 'x');
      const got = await storage.templates.get('bad');
      expect(got).toMatchObject({ ok: false, code: 'IO_ERROR' });
      if (!got.ok) expect(got.message).not.toContain(directory);
      const listed = await storage.templates.list();
      expect(listed).toEqual({ ok: true, value: [] });
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('never follows links that leave the directory', async () => {
    const directory = await temporary();
    const outside = await temporary();
    try {
      await writeFile(
        join(outside, 'secret.json'),
        JSON.stringify({ revision: 1, updatedAt: 't', template: { secret: true } }),
      );
      const storage = await createFileStorage({ directory });
      try {
        await symlink(join(outside, 'secret.json'), join(directory, 'templates', 'link.json'));
      } catch {
        return;
      }
      expect(await storage.templates.get('link')).toMatchObject({ ok: false, code: 'NOT_FOUND' });
      expect(await storage.templates.list()).toEqual({ ok: true, value: [] });
      expect(await storage.templates.delete('link')).toMatchObject({
        ok: false,
        code: 'NOT_FOUND',
      });
    } finally {
      await rm(directory, { recursive: true, force: true });
      await rm(outside, { recursive: true, force: true });
    }
  });

  it('refuses a storage directory whose subdirectory is a link', async () => {
    const directory = await temporary();
    const outside = await temporary();
    try {
      try {
        await symlink(outside, join(directory, 'templates'), 'dir');
      } catch {
        return;
      }
      await expect(createFileStorage({ directory })).rejects.toThrow();
    } finally {
      await rm(directory, { recursive: true, force: true });
      await rm(outside, { recursive: true, force: true });
    }
  });

  it('writes only inside the directory for hostile identifiers', async () => {
    const directory = await temporary();
    const parent = join(directory, 'store');
    await mkdir(parent);
    try {
      const storage = await createFileStorage({ directory: parent });
      for (const id of ['../escape', '..\\escape', 'a/../../escape']) {
        expect(await storage.templates.save(id, DOC, 0)).toMatchObject({
          ok: false,
          code: 'INVALID_ID',
        });
      }
      expect(await readdir(directory)).toEqual(['store']);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
