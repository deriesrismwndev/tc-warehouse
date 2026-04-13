/**
 * Frontend Type Definitions
 *
 * Mirrors the backend interfaces for type-safe API communication.
 * All types are readonly to enforce immutability in the UI layer.
 */

export enum ProductUom {
  PCS = 'pcs',
  BOX = 'box',
  DOZEN = 'dozen',
}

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
  readonly lastSyncedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface IPaginationMeta {
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly totalPages: number;
}

export interface IPaginatedResponse<T> {
  readonly data: T[];
  readonly pagination: IPaginationMeta;
}

export interface IApiResponse<T> {
  readonly success: boolean;
  readonly data?: T;
  readonly message?: string;
  readonly error?: {
    readonly code: string;
    readonly message: string;
  };
}

export interface ICreateProductPayload {
  partNumber: string;
  productName: string;
  brand?: string;
  salesPrice?: number;
  costPrice?: number;
  uom?: ProductUom;
  description?: string;
}

export interface IUpdateProductPayload {
  productName?: string;
  brand?: string;
  salesPrice?: number;
  costPrice?: number;
  uom?: ProductUom;
  description?: string;
}

export interface IBulkUpdateItem {
  partNumber: string;
  productName?: string;
  brand?: string;
  salesPrice?: number;
  costPrice?: number;
  uom?: ProductUom;
  description?: string;
}

export interface IBulkUpdateResult {
  readonly partNumber: string;
  readonly status: 'updated' | 'error';
  readonly message: string;
  readonly odooId?: number;
}

export interface ISyncResult {
  readonly direction: 'pull' | 'push';
  readonly totalRecords: number;
  readonly successCount: number;
  readonly errorCount: number;
  readonly errors: Array<{
    readonly partNumber: string;
    readonly error: string;
  }>;
  readonly syncedAt: string;
}

export interface ISyncLog {
  readonly id: string;
  readonly direction: 'pull' | 'push';
  readonly status: 'pending' | 'in_progress' | 'completed' | 'failed';
  readonly totalRecords: number;
  readonly successCount: number;
  readonly errorCount: number;
  readonly startedAt: string | null;
  readonly completedAt: string | null;
  readonly createdAt: string;
}
