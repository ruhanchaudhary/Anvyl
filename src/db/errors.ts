/** Errors the repository throws on purpose, with messages fit to show a developer. */

export class NotFoundError extends Error {
  constructor(what: string, id: string) {
    super(`${what} ${id} was not found.`);
    this.name = 'NotFoundError';
  }
}

export class UnfinishedWorkoutError extends Error {
  constructor(public readonly workoutId: string) {
    super('A workout is already in progress. Finish it before starting another.');
    this.name = 'UnfinishedWorkoutError';
  }
}

export class InvalidOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidOperationError';
  }
}

export class MigrationError extends Error {
  constructor(
    public readonly migrationId: number,
    public readonly migrationName: string,
    cause: unknown,
  ) {
    super(
      `Database update ${migrationId} (${migrationName}) failed and was rolled back. ` +
        `Your saved data was not changed. Details: ${errorText(cause)}`,
    );
    this.name = 'MigrationError';
  }
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
