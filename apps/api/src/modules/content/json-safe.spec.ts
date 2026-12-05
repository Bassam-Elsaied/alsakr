import { describe, expect, it } from 'vitest';
import { jsonSafe } from './json-safe.js';

class Decimal2 {
  constructor(
    readonly s: number,
    readonly e: number,
    readonly d: number[],
  ) {}

  static isDecimal(value: unknown) {
    return value instanceof Decimal2;
  }

  toString() {
    return '24500';
  }
}

describe('jsonSafe', () => {
  it('serializes a Prisma decimal as a string', () => {
    expect(jsonSafe({ price: new Decimal2(1, 4, [24500]) })).toEqual({ price: '24500' });
  });
});
