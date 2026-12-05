import { randomUUID } from 'node:crypto';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { RedisService } from '../../redis/redis.service.js';

export type RealtimeEvent = {
  type: string;
  conversationId?: string;
  messageId?: string;
  message?: {
    id: string;
    body: string;
    authorType: string;
    sequence: number;
    createdAt?: string | Date;
    clientMessageId?: string | null;
  };
  status?: string;
  state?: string;
  authorType?: string;
  active?: boolean;
  participantKey?: string;
  sequence?: number;
  visitorSessionId?: string;
};

@Injectable()
export class RealtimeService implements OnModuleInit {
  private readonly source = randomUUID();
  private readonly handlers: Array<(event: RealtimeEvent) => void> = [];

  constructor(private readonly redis: RedisService) {}

  on(handler: (event: RealtimeEvent) => void): void {
    this.handlers.push(handler);
  }

  fanout(event: RealtimeEvent): void {
    this.dispatch(event);
    void this.redis.client.publish('alsakr:events', JSON.stringify({ ...event, source: this.source })).catch(() => undefined);
  }

  async onModuleInit(): Promise<void> {
    await this.redis.subscriber.subscribe('alsakr:events');
    this.redis.subscriber.on('message', (_channel: string, raw: string) => {
      try {
        const parsed = JSON.parse(raw) as RealtimeEvent & { source?: string };
        if (parsed.source === this.source) return;
        const { source: _source, ...event } = parsed;
        this.dispatch(event);
      } catch {
        // Ignore malformed fanout payloads.
      }
    });
  }

  private dispatch(event: RealtimeEvent): void {
    for (const handler of this.handlers) {
      try {
        handler(event);
      } catch {
        // One listener must not stop the others.
      }
    }
  }
}
