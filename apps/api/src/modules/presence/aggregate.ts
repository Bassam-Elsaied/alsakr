export type PresenceStatus = 'online' | 'offline' | 'unknown';

export function aggregatePresence(input: { redisAvailable: boolean; onlineEligibleUsers: number }): PresenceStatus {
  if (!input.redisAvailable) return 'unknown';
  return input.onlineEligibleUsers > 0 ? 'online' : 'offline';
}
