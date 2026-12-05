import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';
import { env } from '../env.js';

@Injectable()
export class RedisService implements OnModuleDestroy {
  readonly client: Redis;
  readonly subscriber: Redis;

  constructor() {
    const url = env().REDIS_URL;
    this.client = new Redis(url, { maxRetriesPerRequest: 2, enableReadyCheck: true });
    this.subscriber = new Redis(url, { maxRetriesPerRequest: 2, enableReadyCheck: true });
  }

  async ping(): Promise<boolean> {
    try {
      return (await this.client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled([this.client.quit(), this.subscriber.quit()]);
  }
}
