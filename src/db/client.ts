import { openDatabaseSync } from 'expo-sqlite';
import { SqlExecutor, SqlParam } from './executor';
import { runMigrations } from './migrations';
import { createDatabaseRepository, DatabaseRepository } from './repository';
import { seedInitialData } from './seed';

const DB_NAME = 'pixel_pocket.db';

let cachedRepo: DatabaseRepository | null = null;

function createExpoSqliteExecutor(): SqlExecutor {
  const db = openDatabaseSync(DB_NAME);
  db.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  return {
    execSync(sql: string): void {
      db.execSync(sql);
    },
    runSync(sql: string, params: SqlParam[] = []): void {
      db.runSync(sql, params);
    },
    getFirstSync<T>(sql: string, params: SqlParam[] = []): T | null {
      return db.getFirstSync<T>(sql, params);
    },
    getAllSync<T>(sql: string, params: SqlParam[] = []): T[] {
      return db.getAllSync<T>(sql, params);
    },
    withTransactionSync<T>(fn: () => T): T {
      let result!: T;
      db.withTransactionSync(() => {
        result = fn();
      });
      return result;
    },
  };
}

export function getDatabaseRepository(): DatabaseRepository {
  if (!cachedRepo) {
    const executor = createExpoSqliteExecutor();
    runMigrations(executor);
    seedInitialData(executor);
    cachedRepo = createDatabaseRepository(executor);
  }
  return cachedRepo;
}
