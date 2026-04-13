/**
 * Initial Migration: Create Products Table
 *
 * Creates the warehouse products table with all required fields,
 * indexes for performance, and proper constraints.
 */

import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateProductsTable1700000000001 implements MigrationInterface {
  public readonly name = 'CreateProductsTable1700000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create ENUM type for UOM
    await queryRunner.query(
      `CREATE TYPE "product_uom_enum" AS ENUM ('pcs', 'box', 'dozen')`,
    );

    // Create products table
    await queryRunner.createTable(
      new Table({
        name: 'products',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          {
            name: 'odoo_id',
            type: 'integer',
            isNullable: true,
            isUnique: true,
          },
          {
            name: 'part_number',
            type: 'varchar',
            length: '100',
            isUnique: true,
            isNullable: false,
          },
          {
            name: 'product_name',
            type: 'varchar',
            length: '255',
            isNullable: false,
          },
          {
            name: 'brand',
            type: 'varchar',
            length: '255',
            isNullable: true,
          },
          {
            name: 'sales_price',
            type: 'decimal',
            precision: 15,
            scale: 2,
            default: 0,
          },
          {
            name: 'cost_price',
            type: 'decimal',
            precision: 15,
            scale: 2,
            default: 0,
          },
          {
            name: 'uom',
            type: 'product_uom_enum',
            default: `'pcs'`,
          },
          {
            name: 'description',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'last_synced_at',
            type: 'timestamp with time zone',
            isNullable: true,
          },
          {
            name: 'created_at',
            type: 'timestamp with time zone',
            default: 'NOW()',
          },
          {
            name: 'updated_at',
            type: 'timestamp with time zone',
            default: 'NOW()',
          },
        ],
      }),
      true,
    );

    // Index on part_number for fast lookups
    await queryRunner.createIndex(
      'products',
      new TableIndex({
        name: 'IDX_PRODUCTS_PART_NUMBER',
        columnNames: ['part_number'],
      }),
    );

    // Index on odoo_id for sync operations
    await queryRunner.createIndex(
      'products',
      new TableIndex({
        name: 'IDX_PRODUCTS_ODOO_ID',
        columnNames: ['odoo_id'],
      }),
    );

    // Index on product_name for search
    await queryRunner.createIndex(
      'products',
      new TableIndex({
        name: 'IDX_PRODUCTS_NAME',
        columnNames: ['product_name'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropIndex('products', 'IDX_PRODUCTS_NAME');
    await queryRunner.dropIndex('products', 'IDX_PRODUCTS_ODOO_ID');
    await queryRunner.dropIndex('products', 'IDX_PRODUCTS_PART_NUMBER');
    await queryRunner.dropTable('products');
    await queryRunner.query(`DROP TYPE "product_uom_enum"`);
  }
}
