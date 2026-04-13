/**
 * Odoo Integration Module
 *
 * Provides OdooService for XML-RPC communication with Odoo.
 * Depends on RedisModule for session caching.
 */

import { Module } from '@nestjs/common';
import { OdooService } from './odoo.service';

@Module({
  providers: [OdooService],
  exports: [OdooService],
})
export class OdooModule {}
