import { SqlExecutor, SqlParam } from '../../src/db/executor';

// Uses Node 24's built-in SQLite engine so tests run against real SQLite (FKs, CHECKs, transactions)
// without native compilation overhead.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (path: string) => {
    exec(sql: string): void;
    prepare(sql: string): {
      run(...params: SqlParam[]): void;
      get(...params: SqlParam[]): Record<string, unknown> | undefined;
      all(...params: SqlParam[]): Record<string, unknown>[];
    };
    close(): void;
  };
};

export function createInMemorySqliteExecutor(): SqlExecutor & { close(): void } {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');

  return {
    execSync(sql: string): void {
      db.exec(sql);
    },
    runSync(sql: string, params: SqlParam[] = []): void {
      db.prepare(sql).run(...params);
    },
    getFirstSync<T>(sql: string, params: SqlParam[] = []): T | null {
      const row = db.prepare(sql).get(...params);
      return row ? ({ ...row } as T) : null;
    },
    getAllSync<T>(sql: string, params: SqlParam[] = []): T[] {
      return db.prepare(sql).all(...params).map((row) => ({ ...row }) as T);
    },
    withTransactionSync<T>(fn: () => T): T {
      db.exec('BEGIN IMMEDIATE;');
      try {
        const result = fn();
        db.exec('COMMIT;');
        return result;
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    },
    close(): void {
      db.close();
    },
  };
}
