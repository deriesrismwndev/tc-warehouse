/**
 * Global Exception Filter
 *
 * Catches unhandled exceptions and formats consistent error responses.
 */

import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response, Request } from 'express';

interface ErrorResponseBody {
  success: false;
  error: {
    code: string;
    message: string;
    statusCode: number;
    timestamp: string;
    path: string;
  };
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode: number;
    let message: string;
    let errorCode: string;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null
      ) {
        const responseObj = exceptionResponse as Record<string, unknown>;
        message = Array.isArray(responseObj['message'])
          ? (responseObj['message'] as string[]).join(', ')
          : String(responseObj['message'] || exception.message);
      } else {
        message = exception.message;
      }

      errorCode = `ERR_${statusCode}`;
    } else if (exception instanceof Error) {
      statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
      message = exception.message;
      errorCode = 'ERR_INTERNAL';

      // Log full stack for internal errors
      this.logger.error(
        `Unhandled exception: ${exception.message}`,
        exception.stack,
      );
    } else {
      statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
      message = 'An unexpected error occurred';
      errorCode = 'ERR_UNKNOWN';
    }

    const errorResponse: ErrorResponseBody = {
      success: false,
      error: {
        code: errorCode,
        message,
        statusCode,
        timestamp: new Date().toISOString(),
        path: request.url,
      },
    };

    // Log all non-200 responses
    if (statusCode >= 400) {
      this.logger.warn(
        `[${request.method}] ${request.url} → ${statusCode}: ${message}`,
      );
    }

    response.status(statusCode).json(errorResponse);
  }
}
