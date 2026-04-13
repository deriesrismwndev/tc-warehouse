/**
 * Product Data Interface
 *
 * Represents the canonical product data shape used across
 * the application boundary (between services, controllers, and external systems).
 */

import { ProductUom } from '../enums';

export interface IProduct {
  readonly id: string;
  readonly odooId: number | null;
  readonly partNumber: string;
  readonly productName: string;
  readonly brand: string | null;
  readonly salesPrice: number;
  readonly costPrice: number;
  readonly uom: ProductUom;
  readonly description: string | null;
  readonly lastSyncedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * Product data as received from Odoo API
 */
export interface IOdooProduct {
  readonly odoo_id: number;
  readonly part_number: string;
  readonly product_name: string;
  readonly brand: string;
  readonly sales_price: number;
  readonly cost_price: number;
  readonly uom: string;
  readonly description: string;
}

/**
 * Bulk update result for a single product
 */
export interface IBulkUpdateResult {
  readonly partNumber: string;
  readonly status: 'updated' | 'error';
  readonly message: string;
  readonly odooId?: number;
}

/**
 * Sync operation result summary
 */
export interface ISyncResult {
  readonly direction: 'pull' | 'push';
  readonly totalRecords: number;
  readonly successCount: number;
  readonly errorCount: number;
  readonly errors: Array<{
    readonly partNumber: string;
    readonly error: string;
  }>;
  readonly syncedAt: Date;
}
