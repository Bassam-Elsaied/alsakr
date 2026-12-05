import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { AvailabilityPreference } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RedisService } from '../../redis/redis.service.js';
import { aggregatePresence, type PresenceStatus } from './aggregate.js';

const LEASE_SECONDS = 45;

@Injectable()
export class PresenceService implements OnModuleInit, OnModuleDestroy {
  readonly changes = new EventEmitter();
  private timer?: NodeJS.Timeout;
  private lastStatus: PresenceStatus = 'unknown';

  constructor(
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.reconcile();
    }, 5000);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async register(userId: string, socketId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
    });
    const eligible = Boolean(
      user &&
        user.status === 'ACTIVE' &&
        user.roles.some((entry) => entry.role.permissions.some((item) => item.permission.key === 'chat.reply')),
    );
    await this.redis.client
      .multi()
      .set(`presence:lease:${userId}:${socketId}`, '1', 'EX', LEASE_SECONDS)
      .sadd(`presence:sockets:${userId}`, socketId)
      .sadd('presence:tracked', userId)
      .hset(`presence:meta:${userId}`, {
        pref: user?.availabilityPreference ?? 'OFFLINE',
        eligible: eligible ? '1' : '0',
      })
      .exec();
    await this.reconcile();
  }

  async heartbeat(userId: string, socketId: string): Promise<void> {
    await this.redis.client.expire(`presence:lease:${userId}:${socketId}`, LEASE_SECONDS);
  }

  async disconnect(userId: string, socketId: string): Promise<void> {
    await this.redis.client.del(`presence:lease:${userId}:${socketId}`);
    await this.redis.client.srem(`presence:sockets:${userId}`, socketId);
    await this.reconcile();
  }

  async setPreference(userId: string, preference: AvailabilityPreference): Promise<void> {
    await this.prisma.user.update({ where: { id: userId }, data: { availabilityPreference: preference } });
    await this.redis.client.hset(`presence:meta:${userId}`, 'pref', preference);
    await this.reconcile();
  }

  async revoke(userId: string): Promise<void> {
    await this.redis.client.hset(`presence:meta:${userId}`, 'eligible', '0');
    const sockets = await this.redis.client.smembers(`presence:sockets:${userId}`);
    if (sockets.length) {
      await this.redis.client.del(...sockets.map((socketId) => `presence:lease:${userId}:${socketId}`));
    }
    await this.reconcile();
    this.changes.emit('revoke', userId);
  }

  async snapshot(): Promise<PresenceStatus> {
    try {
      await this.redis.client.ping();
      return aggregatePresence({ redisAvailable: true, onlineEligibleUsers: await this.countOnline() });
    } catch {
      return 'unknown';
    }
  }

  private async reconcile(): Promise<void> {
    try {
      const status = aggregatePresence({ redisAvailable: true, onlineEligibleUsers: await this.countOnline() });
      if (status !== this.lastStatus) {
        this.lastStatus = status;
        this.changes.emit('changed', status);
      }
    } catch {
      if (this.lastStatus !== 'unknown') {
        this.lastStatus = 'unknown';
        this.changes.emit('changed', 'unknown');
      }
    }
  }

  private async countOnline(): Promise<number> {
    const hoursOpen = await this.hoursAllowOnline();
    const ids = await this.redis.client.smembers('presence:tracked');
    let online = 0;
    for (const userId of ids) {
      const sockets = await this.redis.client.smembers(`presence:sockets:${userId}`);
      let alive = 0;
      for (const socketId of sockets) {
        const exists = await this.redis.client.exists(`presence:lease:${userId}:${socketId}`);
        if (exists) alive += 1;
        else await this.redis.client.srem(`presence:sockets:${userId}`, socketId);
      }
      const meta = await this.redis.client.hgetall(`presence:meta:${userId}`);
      if (hoursOpen && alive > 0 && meta.pref === 'AVAILABLE' && meta.eligible === '1') online += 1;
    }
    return online;
  }

  private async hoursAllowOnline(): Promise<boolean> {
    const settings = await this.prisma.companySettings.findUnique({
      where: { id: 'default' },
      include: { hours: true },
    });
    if (!settings || settings.presencePolicy !== 'BUSINESS_HOURS' || settings.hours.length === 0) return true;
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: settings.timezone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date());
    const weekdayName = parts.find((part) => part.type === 'weekday')?.value ?? '';
    const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0');
    const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? '0');
    const weekday = { Sun: 7, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[weekdayName];
    if (!weekday) return true;
    const nowMinute = hour * 60 + minute;
    return settings.hours.some(
      (row) => row.weekday === weekday && !row.closed && row.startMinute != null && row.endMinute != null && nowMinute >= row.startMinute && nowMinute < row.endMinute,
    );
  }
}
