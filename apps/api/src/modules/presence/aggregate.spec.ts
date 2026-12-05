import { describe, expect, it } from 'vitest';
import { aggregatePresence } from './aggregate.js';

describe('aggregatePresence', () => {
  it('never reports online when Redis is unavailable', () => {
    expect(aggregatePresence({ redisAvailable: false, onlineEligibleUsers: 3 })).toBe('unknown');
  });

  it('is online only while an eligible lease exists', () => {
    expect(aggregatePresence({ redisAvailable: true, onlineEligibleUsers: 1 })).toBe('online');
    expect(aggregatePresence({ redisAvailable: true, onlineEligibleUsers: 0 })).toBe('offline');
  });
});
