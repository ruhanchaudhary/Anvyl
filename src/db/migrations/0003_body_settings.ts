import type { Migration } from './types';

// Never edit this file once it is merged: add a new migration instead.

const sql = `
-- Which figure the body map draws. It never changes any training math.
ALTER TABLE settings ADD COLUMN body_shown TEXT NOT NULL DEFAULT 'male'
  CHECK (body_shown IN ('male', 'female'));
-- 1 draws the glowing visuals more cheaply, for slower phones.
ALTER TABLE settings ADD COLUMN lite_mode INTEGER NOT NULL DEFAULT 0
  CHECK (lite_mode IN (0, 1));
`;

export const migration0003: Migration = { id: 3, name: 'body map settings', sql };
