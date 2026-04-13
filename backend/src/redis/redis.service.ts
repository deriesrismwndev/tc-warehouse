/**
 * Redis Service
 *
 * Manages Redis connections and provides caching operations.
 * Primary use: caching Odoo session IDs to avoid re-authentication
 * on every XML-RPC request.
 *
 * Design: Uses ioredis with lazy initialization and graceful shutdown.
 */

import {
  Injectable,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;

  constructor(private readonly configService: ConfigService) {}

  /**
   * Get or create the Redis client instance (lazy initialization).
   */
  private getClient(): Redis {
    if (!this.client) {
      this.client = new Redis({
        host: this.configService.get<string>('REDIS_HOST', 'localhost'),
        port: this.configService.get<number>('REDIS_PORT', 6379),
        retryStrategy: (times: number): number => {
          const delay = Math.min(times * 100, 3000);
          this.logger.warn(
            `Redis connection retry #${times}, next attempt in ${delay}ms`,
          );
          return delay;
        },
        maxRetriesPerRequest: 3,
      });

      this.client.on('connect', () => {
        this.logger.log('Redis connected successfully');
      });

      this.client.on('error', (error: Error) => {
        this.logger.error(`Redis error: ${error.message}`);
      });
    }

    return this.client;
  }

  /**
   * Store a value in Redis with optional TTL (in seconds).
   */
  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const client = this.getClient();
    if (ttlSeconds) {
      await client.setex(key, ttlSeconds, value);
    } else {
      await client.set(key, value);
    }
  }

  /**
   * Retrieve a value from Redis.
   * Returns null if the key does not exist or has expired.
   */
  async get(key: string): Promise<string | null> {
    const client = this.getClient();
    return client.get(key);
  }

  /**
   * Delete a key from Redis.
   */
  async del(key: string): Promise<void> {
    const client = this.getClient();
    await client.del(key);
  }

  /**
   * Check if a key exists in Redis.
   */
  async exists(key: string): Promise<boolean> {
    const client = this.getClient();
    const result = await client.exists(key);
    return result === 1;
  }

  /**
   * Graceful shutdown - close Redis connection on module destroy.
   */
  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.logger.log('Redis connection closed');
    }
  }
}
