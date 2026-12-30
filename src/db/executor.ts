export type SqlParam = string | number | null;

export interface SqlExecutor {
  execSync(sql: string): void;
  runSync(sql: string, params?: SqlParam[]): void;
  getFirstSync<T>(sql: string, params?: SqlParam[]): T | null;
  getAllSync<T>(sql: string, params?: SqlParam[]): T[];
  withTransactionSync<T>(fn: () => T): T;
}
