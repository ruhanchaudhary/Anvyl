// Just the part of Node's built-in `node:crypto` the tests use; see node-sqlite.d.ts.
declare module 'node:crypto' {
  export function createHash(algorithm: 'sha256'): {
    update(text: string): { digest(encoding: 'hex'): string };
  };
}
