/**
 * Create Sync Logs Table Migration
 *
 * Tracks synchronization operations between the warehouse system
 * and Odoo for audit trail and debugging purposes.
 */

import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateSyncLogsTable1700000000002 implements MigrationInterface {
  public readonly name = 'CreateSyncLogsTable1700000000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create ENUM for sync direction
    await queryRunner.query(
      `CREATE TYPE "sync_direction_enum" AS ENUM ('pull', 'push')`,
    );

    // Create ENUM for sync status
    await queryRunner.query(
      `CREATE TYPE "sync_status_enum" AS ENUM ('pending', 'in_progress', 'completed', 'failed')`,
    );

    await queryRunner.createTable(
      new Table({
        name: 'sync_logs',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          {
            name: 'direction',
            type: 'sync_direction_enum',
            isNullable: false,
          },
          {
            name: 'status',
            type: 'sync_status_enum',
            default: `'pending'`,
          },
          {
            name: 'total_records',
            type: 'integer',
            default: 0,
          },
          {
            name: 'success_count',
            type: 'integer',
            default: 0,
          },
          {
            name: 'error_count',
            type: 'integer',
            default: 0,
          },
          {
            name: 'error_details',
            type: 'jsonb',
            isNullable: true,
          },
          {
            name: 'started_at',
            type: 'timestamp with time zone',
            isNullable: true,
          },
          {
            name: 'completed_at',
            type: 'timestamp with time zone',
            isNullable: true,
          },
          {
            name: 'created_at',
            type: 'timestamp with time zone',
            default: 'NOW()',
          },
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'sync_logs',
      new TableIndex({
        name: 'IDX_SYNC_LOGS_DIRECTION',
        columnNames: ['direction'],
      }),
    );

    await queryRunner.createIndex(
      'sync_logs',
      new TableIndex({
        name: 'IDX_SYNC_LOGS_STATUS',
        columnNames: ['status'],
      }),
    );

    await queryRunner.createIndex(
      'sync_logs',
      new TableIndex({
        name: 'IDX_SYNC_LOGS_CREATED_AT',
        columnNames: ['created_at'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropIndex('sync_logs', 'IDX_SYNC_LOGS_CREATED_AT');
    await queryRunner.dropIndex('sync_logs', 'IDX_SYNC_LOGS_STATUS');
    await queryRunner.dropIndex('sync_logs', 'IDX_SYNC_LOGS_DIRECTION');
    await queryRunner.dropTable('sync_logs');
    await queryRunner.query(`DROP TYPE "sync_status_enum"`);
    await queryRunner.query(`DROP TYPE "sync_direction_enum"`);
  }
}
