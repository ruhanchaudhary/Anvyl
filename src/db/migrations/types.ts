export type Migration = {
  /** 1, 2, 3 … in order, with no gaps. */
  id: number;
  name: string;
  sql: string;
};
