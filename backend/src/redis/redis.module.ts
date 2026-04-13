/**
 * Redis Module
 *
 * Provides a Redis client for session caching and
 * Odoo authentication token storage.
 * Avoids re-authenticating with Odoo on every request.
 */

import { Module, Global } from '@nestjs/common';
import { RedisService } from './redis.service';

@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
