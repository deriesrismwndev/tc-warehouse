/**
 * API Key Guard
 *
 * Protects endpoints via 'x-api-key' header.
 * Use @Public() to skip authentication.
 */

import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly logger = new Logger(ApiKeyGuard.name);
  private readonly apiKey: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
  ) {
    this.apiKey = this.configService.get<string>(
      'API_KEY',
      'tc-warehouse-api-key-2026',
    );
  }

  /**
   * Validate the incoming request's API key.
   *
   * @param context - Execution context containing the request
   * @returns true if authenticated, throws UnauthorizedException otherwise
   */
  canActivate(context: ExecutionContext): boolean {
    // Check if the route is marked as public
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const providedKey = request.headers['x-api-key'] as string | undefined;

    if (!providedKey) {
      this.logger.warn(
        `Unauthorized request: Missing API key from ${request.ip}`,
      );
      throw new UnauthorizedException(
        'API key is required. Provide it via the x-api-key header.',
      );
    }

    if (providedKey !== this.apiKey) {
      this.logger.warn(
        `Unauthorized request: Invalid API key from ${request.ip}`,
      );
      throw new UnauthorizedException('Invalid API key.');
    }

    return true;
  }
}
