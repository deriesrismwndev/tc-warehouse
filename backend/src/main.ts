/**
 * Application Entry Point
 *
 * Bootstraps the NestJS application with:
 * - Global validation pipes for DTO validation
 * - Global exception filter for consistent error responses
 * - Global logging interceptor for request tracking
 * - Global prefix '/api' for all routes
 * - Swagger/OpenAPI documentation
 * - CORS configuration for frontend access
 */

import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters';
import { LoggingInterceptor } from './common/interceptors';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  // Global API prefix
  app.setGlobalPrefix('api');

  // Enable CORS for frontend
  app.enableCors({
    origin: ['http://localhost:3000', 'http://frontend:3000'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    credentials: true,
  });

  // Global exception filter - consistent error responses
  app.useGlobalFilters(new GlobalExceptionFilter());

  // Global logging interceptor - request/response tracking
  app.useGlobalInterceptors(new LoggingInterceptor());

  // Global validation pipe - enforces DTO validation on all endpoints
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger / OpenAPI documentation
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Warehouse System API')
    .setDescription(
      'REST API for Warehouse Management System integrated with Odoo Inventory',
    )
    .setVersion('1.0.0')
    .addApiKey(
      { type: 'apiKey', name: 'x-api-key', in: 'header' },
      'api-key',
    )
    .addTag('products', 'Product management operations')
    .addTag('sync', 'Odoo synchronization operations')
    .addTag('health', 'Health check endpoints')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 4000;
  await app.listen(port);

  logger.log(`🚀 Warehouse System API running on port ${port}`);
  logger.log(`📚 Swagger docs available at http://localhost:${port}/api/docs`);
}

bootstrap();
