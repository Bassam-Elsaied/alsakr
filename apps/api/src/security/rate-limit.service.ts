import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { RedisService } from '../redis/redis.service.js';

@Injectable()
export class RateLimitService {
  constructor(private readonly redis: RedisService) {}

  async consume(key: string, limit: number, windowSeconds: number): Promise<void> {
    try {
      const redisKey = `rl:${key}`;
      const count = await this.redis.client.incr(redisKey);
      if (count === 1) await this.redis.client.expire(redisKey, windowSeconds);
      if (count > limit) {
        throw new HttpException({ code: 'rate_limited', message: 'Too many requests' }, HttpStatus.TOO_MANY_REQUESTS);
      }
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new HttpException(
        { code: 'dependency_unavailable', message: 'Please try again shortly' },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }
}
