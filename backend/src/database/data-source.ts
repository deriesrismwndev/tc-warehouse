/**
 * TypeORM Data Source Configuration
 *
 * Used by TypeORM CLI for migration generation and execution.
 * Reads environment variables directly (not via ConfigService)
 * since CLI runs outside the NestJS context.
 */

import { DataSource } from 'typeorm';

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USER || 'warehouse_user',
  password: process.env.DB_PASSWORD || 'warehouse_secret_2026',
  database: process.env.DB_NAME || 'warehouse_db',
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  synchronize: false,
});
