/**
 * The small SQL interface the repository uses. The app backs it with expo-sqlite
 * (`database.ts`); tests back it with Node's built-in SQLite (`testing/nodeDriver.ts`), so the
 * same SQL runs in both.
 */

export type SqlValue = string | number | null;
export type SqlParams = readonly SqlValue[];

export type SqlExecutor = {
  /** Runs one or more statements with no parameters and no result. */
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlParams): Promise<{ changes: number }>;
  all<Row>(sql: string, params?: SqlParams): Promise<Row[]>;
  first<Row>(sql: string, params?: SqlParams): Promise<Row | null>;
};

export type SqlDriver = SqlExecutor & {
  /**
   * Runs `work` in one transaction: it commits if `work` resolves and rolls back if it throws.
   * Nothing else touches the database until it finishes.
   */
  transaction<T>(work: (tx: SqlExecutor) => Promise<T>): Promise<T>;
};

/**
 * Wraps a raw connection so every call runs one at a time, in order.
 *
 * expo-sqlite on web has no exclusive transaction, and its `withTransactionAsync` lets other
 * queries run in the middle of a transaction (Expo SDK 58 docs). A query that slipped in would
 * commit or roll back with someone else's transaction. Queuing every call, and holding the queue
 * for a whole transaction, rules that out on every platform.
 */
export function createSerialDriver(raw: SqlExecutor): SqlDriver {
  let tail: Promise<unknown> = Promise.resolve();

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = tail.then(task, task);
    tail = result.catch(() => undefined);
    return result;
  }

  return {
    exec: (sql) => enqueue(() => raw.exec(sql)),
    run: (sql, params) => enqueue(() => raw.run(sql, params)),
    all: <Row>(sql: string, params?: SqlParams) => enqueue(() => raw.all<Row>(sql, params)),
    first: <Row>(sql: string, params?: SqlParams) => enqueue(() => raw.first<Row>(sql, params)),
    transaction: <T>(work: (tx: SqlExecutor) => Promise<T>) =>
      enqueue(async () => {
        await raw.exec('BEGIN IMMEDIATE');
        let result: T;
        try {
          result = await work(raw);
        } catch (error) {
          await raw.exec('ROLLBACK');
          throw error;
        }
        await raw.exec('COMMIT');
        return result;
      }),
  };
}
