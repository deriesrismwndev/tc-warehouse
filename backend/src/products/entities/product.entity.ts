/**
 * Product Entity
 *
 * TypeORM entity mapping to the 'products' table.
 * Represents a product record in the local warehouse database.
 *
 * This entity stores a cached copy of Odoo product data along with
 * the odoo_id reference for synchronization purposes.
 */

import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { ProductUom } from '../../common/enums';

@Entity('products')
export class ProductEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'odoo_id', type: 'integer', nullable: true, unique: true })
  @Index('IDX_PRODUCTS_ODOO_ID')
  odooId!: number | null;

  @Column({ name: 'part_number', type: 'varchar', length: 100, unique: true })
  @Index('IDX_PRODUCTS_PART_NUMBER')
  partNumber!: string;

  @Column({ name: 'product_name', type: 'varchar', length: 255 })
  @Index('IDX_PRODUCTS_NAME')
  productName!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  brand!: string | null;

  @Column({
    name: 'sales_price',
    type: 'decimal',
    precision: 15,
    scale: 2,
    default: 0,
    transformer: {
      to: (value: number): number => value,
      from: (value: string): number => parseFloat(value || '0'),
    },
  })
  salesPrice!: number;

  @Column({
    name: 'cost_price',
    type: 'decimal',
    precision: 15,
    scale: 2,
    default: 0,
    transformer: {
      to: (value: number): number => value,
      from: (value: string): number => parseFloat(value || '0'),
    },
  })
  costPrice!: number;

  @Column({
    type: 'enum',
    enum: ProductUom,
    default: ProductUom.PCS,
  })
  uom!: ProductUom;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'last_synced_at', type: 'timestamptz', nullable: true })
  lastSyncedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
