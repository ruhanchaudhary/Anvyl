/** The one part of Node's file system that tests use, declared here to avoid adding @types/node. */
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string;
}
