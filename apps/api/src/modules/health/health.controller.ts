import { Controller, Get, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RedisService } from '../../redis/redis.service.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      const redis = await this.redis.ping();
      if (!redis) throw new Error('redis');
      return { status: 'ok' };
    } catch {
      throw new HttpException({ code: 'unavailable', message: 'Not ready' }, HttpStatus.SERVICE_UNAVAILABLE);
    }
  }
}
