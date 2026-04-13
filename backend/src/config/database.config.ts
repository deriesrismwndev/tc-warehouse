/**
 * Database Configuration Factory
 *
 * Provides TypeORM configuration from environment variables.
 * Used by AppModule.forRootAsync() for deferred initialization.
 */

import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

export const databaseConfig = (
  configService: ConfigService,
): TypeOrmModuleOptions => ({
  type: 'postgres',
  host: configService.get<string>('DB_HOST', 'localhost'),
  port: configService.get<number>('DB_PORT', 5432),
  username: configService.get<string>('DB_USER', 'warehouse_user'),
  password: configService.get<string>('DB_PASSWORD', 'warehouse_secret_2026'),
  database: configService.get<string>('DB_NAME', 'warehouse_db'),
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  synchronize: false,
  migrationsRun: true,
  migrations: [__dirname + '/../database/migrations/*{.ts,.js}'],
  logging: configService.get<string>('NODE_ENV') === 'development',
});
