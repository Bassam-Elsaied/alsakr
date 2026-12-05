import 'reflect-metadata';
import { Injectable, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { env } from './env.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { PrismaService } from './prisma/prisma.service.js';
import { RedisModule } from './redis/redis.module.js';
import { RedisService } from './redis/redis.service.js';

@Injectable()
class OutboxProcessor implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.flush();
    }, 2000);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async flush(): Promise<void> {
    const events = await this.prisma.outboxEvent.findMany({
      where: { processedAt: null, availableAt: { lte: new Date() } },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });
    for (const event of events) {
      try {
        const payload = event.payload as { tags?: string[]; conversationId?: string; messageId?: string };
        if (event.type === 'chat.message') {
          const row = payload.messageId
            ? await this.prisma.chatMessage.findUnique({
                where: { id: payload.messageId },
                select: {
                  id: true,
                  conversationId: true,
                  sequence: true,
                  body: true,
                  authorType: true,
                  createdAt: true,
                  clientMessageId: true,
                  conversation: { select: { visitorSessionId: true } },
                },
              })
            : null;
          const message = row
            ? {
                id: row.id,
                conversationId: row.conversationId,
                sequence: row.sequence,
                body: row.body,
                authorType: row.authorType,
                createdAt: row.createdAt,
                clientMessageId: row.clientMessageId,
              }
            : null;
          await this.redis.client.publish(
            'alsakr:events',
            JSON.stringify({
              type: 'message.created',
              conversationId: payload.conversationId,
              visitorSessionId: row?.conversation.visitorSessionId,
              message,
            }),
          );
        }
        if (event.type === 'content.published') {
          await fetch(`${env().WEB_INTERNAL_URL}/api/revalidate`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-revalidate-secret': env().INTERNAL_REVALIDATE_SECRET,
            },
            body: JSON.stringify({ tags: payload.tags ?? [] }),
          });
        }
        await this.prisma.outboxEvent.update({
          where: { id: event.id },
          data: {
            processedAt: new Date(),
            payload: event.type === 'mail.password-reset' ? { redacted: true } : event.payload ?? {},
          },
        });
      } catch {
        await this.prisma.outboxEvent.update({
          where: { id: event.id },
          data: {
            attempts: { increment: 1 },
            availableAt: new Date(Date.now() + Math.min(60_000, 2000 * (event.attempts + 1))),
            lastError: 'delivery failed',
          },
        });
      }
    }
  }
}

@Module({
  imports: [PrismaModule, RedisModule],
  providers: [OutboxProcessor],
})
class WorkerModule {}

async function bootstrap(): Promise<void> {
  env();
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();
}

await bootstrap();
