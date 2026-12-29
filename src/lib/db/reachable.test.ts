import { afterEach, describe, expect, it, vi } from 'vitest';

const query = vi.fn();
vi.mock('@neondatabase/serverless', () => ({ neon: () => Object.assign(query, { query }) }));

async function load(url: string) {
  vi.resetModules();
  vi.stubEnv('DATABASE_URL', url);
  return import('./index');
}

describe('assertDatabaseReachable', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('throws when a configured database fails, so ISR keeps the last good page', async () => {
    query.mockRejectedValue(new Error('quota exceeded'));
    const { assertDatabaseReachable } = await load('postgres://u:p@db.test/x');
    await expect(assertDatabaseReachable()).rejects.toThrow();
  });

  it('passes when the database answers', async () => {
    query.mockResolvedValue({ rows: [], rowCount: 0, fields: [] });
    const { assertDatabaseReachable } = await load('postgres://u:p@db.test/x');
    await expect(assertDatabaseReachable()).resolves.toBeUndefined();
  });

  it('does nothing without a database, so local builds still work', async () => {
    query.mockClear();
    const { assertDatabaseReachable } = await load('');
    await assertDatabaseReachable();
    expect(query).not.toHaveBeenCalled();
  });
});
