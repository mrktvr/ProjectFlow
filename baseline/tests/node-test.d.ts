// Only the built-in Node 24 test APIs used by this suite.
declare module 'node:test' {
  export function describe(name: string, suite: () => void): void;
  export function it(name: string, test: () => Promise<void>): void;
}
declare module 'node:assert/strict' {
  const assert: {
    equal(actual: unknown, expected: unknown): void;
    deepEqual(actual: unknown, expected: unknown): void;
    match(actual: string, pattern: RegExp): void;
  };
  export default assert;
}
