/**
 * Root Application Module
 *
 * Orchestrates all feature modules and configures:
 * - Environment configuration via ConfigModule
 * - Database connection via TypeORM
 * - Global API Key authentication via APP_GUARD
 * - Feature modules: Products, Odoo Integration
 * - Infrastructure: Redis cache, health checks
 */

import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_GUARD } from '@nestjs/core';

import { databaseConfig } from './config/database.config';
import { ProductsModule } from './products/products.module';
import { OdooModule } from './odoo-integration/odoo.module';
import { RedisModule } from './redis/redis.module';
import { HealthModule } from './health/health.module';
import { ApiKeyGuard } from './common/guards';

@Module({
  imports: [
    // Global configuration from environment variables
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),

    // TypeORM database connection (async to use ConfigService)
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: databaseConfig,
    }),

    // Feature modules
    RedisModule,
    OdooModule,
    ProductsModule,
    HealthModule,
  ],
  providers: [
    // Global API Key authentication guard
    {
      provide: APP_GUARD,
      useClass: ApiKeyGuard,
    },
  ],
})
export class AppModule {}
