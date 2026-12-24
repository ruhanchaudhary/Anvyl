import type { Migration } from './types';

// Never edit this file once it is merged: add a new migration instead.

const sql = `
-- 1 once the workout has explained what RIR means. After that it is behind an info button.
ALTER TABLE settings ADD COLUMN rir_explained INTEGER NOT NULL DEFAULT 0
  CHECK (rir_explained IN (0, 1));
`;

export const migration0004: Migration = { id: 4, name: 'RIR explained', sql };
