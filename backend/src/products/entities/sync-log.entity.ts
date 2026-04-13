/**
 * Sync Log Entity
 *
 * Tracks synchronization operations between warehouse and Odoo
 * for auditing and debugging purposes.
 */

import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { SyncDirection, SyncStatus } from '../../common/enums';

@Entity('sync_logs')
export class SyncLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'enum',
    enum: SyncDirection,
  })
  @Index('IDX_SYNC_LOGS_DIRECTION')
  direction!: SyncDirection;

  @Column({
    type: 'enum',
    enum: SyncStatus,
    default: SyncStatus.PENDING,
  })
  @Index('IDX_SYNC_LOGS_STATUS')
  status!: SyncStatus;

  @Column({ name: 'total_records', type: 'integer', default: 0 })
  totalRecords!: number;

  @Column({ name: 'success_count', type: 'integer', default: 0 })
  successCount!: number;

  @Column({ name: 'error_count', type: 'integer', default: 0 })
  errorCount!: number;

  @Column({ name: 'error_details', type: 'jsonb', nullable: true })
  errorDetails!: Record<string, unknown>[] | null;

  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt!: Date | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  @Index('IDX_SYNC_LOGS_CREATED_AT')
  createdAt!: Date;
}
