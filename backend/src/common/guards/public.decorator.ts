/**
 * Public Route Decorator
 *
 * Marks a route as public, bypassing authentication guards.
 * Used with ApiKeyGuard to allow unauthenticated access to
 * specific endpoints like health checks.
 *
 * Usage:
 * @Public()
 * @Get('health')
 * getHealth() { ... }
 */

import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Decorator that marks an endpoint as publicly accessible.
 * Routes decorated with @Public() will not require API key authentication.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
