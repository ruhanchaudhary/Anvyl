import type { SqlExecutor } from './driver';
import { InvalidOperationError } from './errors';

/** Tables whose rows are ordered by `position` within a parent. */
export type Ordered =
  | { table: 'workout_exercises'; parent: 'workout_id' }
  | { table: 'sets'; parent: 'workout_exercise_id' }
  | { table: 'routine_exercises'; parent: 'routine_id' }
  | { table: 'split_days'; parent: 'split_id' };

/** The position after the last live row, or 0 for the first. */
export async function nextPosition(tx: SqlExecutor, o: Ordered, parentId: string): Promise<number> {
  const row = await tx.first<{ next: number }>(
    `SELECT COALESCE(MAX(position) + 1, 0) AS next FROM ${o.table}
     WHERE ${o.parent} = ? AND deleted_at IS NULL`,
    [parentId],
  );
  return row?.next ?? 0;
}

/**
 * Sets positions 0, 1, 2 … in the order of `orderedIds`, which must list every live row of the
 * parent exactly once. Run it inside a transaction.
 *
 * SQLite checks the unique position index row by row, so swapping two rows directly would clash
 * partway through. Every row first moves past the highest position in use, then to its place.
 */
export async function reorder(
  tx: SqlExecutor,
  o: Ordered,
  parentId: string,
  orderedIds: readonly string[],
  updatedAt: string,
): Promise<void> {
  const live = await tx.all<{ id: string; position: number }>(
    `SELECT id, position FROM ${o.table} WHERE ${o.parent} = ? AND deleted_at IS NULL`,
    [parentId],
  );
  const liveIds = new Set(live.map((r) => r.id));
  const unique = new Set(orderedIds);
  if (
    unique.size !== orderedIds.length ||
    orderedIds.length !== liveIds.size ||
    orderedIds.some((id) => !liveIds.has(id))
  ) {
    throw new InvalidOperationError(
      'The new order must list every item exactly once, and nothing else.',
    );
  }
  const base = Math.max(-1, ...live.map((r) => r.position)) + 1;
  for (const [i, id] of orderedIds.entries()) {
    await tx.run(`UPDATE ${o.table} SET position = ? WHERE id = ?`, [base + i, id]);
  }
  for (const [i, id] of orderedIds.entries()) {
    await tx.run(`UPDATE ${o.table} SET position = ?, updated_at = ? WHERE id = ?`, [
      i,
      updatedAt,
      id,
    ]);
  }
}

export const WORKOUT_EXERCISES: Ordered = { table: 'workout_exercises', parent: 'workout_id' };
export const SETS: Ordered = { table: 'sets', parent: 'workout_exercise_id' };
export const SPLIT_DAYS: Ordered = { table: 'split_days', parent: 'split_id' };
export const ROUTINE_EXERCISES: Ordered = { table: 'routine_exercises', parent: 'routine_id' };
