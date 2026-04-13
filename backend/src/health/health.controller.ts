/**
 * Health Check Controller
 *
 * Provides endpoints for monitoring service health.
 * Used by Docker health checks and load balancers.
 *
 * This controller is marked as @Public() to allow
 * unauthenticated access for monitoring systems.
 */

import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Public } from '../common/guards';

interface HealthStatus {
  readonly status: string;
  readonly service: string;
  readonly timestamp: string;
  readonly uptime: number;
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  /**
   * GET /api/health
   * Returns the current health status of the API.
   * Public endpoint - no authentication required.
   */
  @Public()
  @Get()
  @ApiOperation({ summary: 'Health check endpoint (public)' })
  getHealth(): HealthStatus {
    return {
      status: 'ok',
      service: 'warehouse-system-api',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    };
  }
}
