/**
 * API Service Layer
 *
 * Centralized HTTP client for communicating with the NestJS backend.
 * All API calls go through this service to ensure consistent
 * error handling, typing, and base URL configuration.
 */

import {
  IApiResponse,
  IPaginatedResponse,
  IProduct,
  ICreateProductPayload,
  IUpdateProductPayload,
  IBulkUpdateItem,
  IBulkUpdateResult,
  ISyncResult,
  ISyncLog,
} from '@/types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

/**
 * Generic fetch wrapper with error handling and typing.
 */
async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;

  const apiKey = process.env.NEXT_PUBLIC_API_KEY;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...options.headers as Record<string, string>,
  };

  if (apiKey) {
    headers['x-api-key'] = apiKey;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({
      message: response.statusText,
    }));
    throw new Error(
      errorBody?.error?.message || errorBody?.message || `API Error: ${response.status}`,
    );
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

// ==========================================
// Product API
// ==========================================

export const productApi = {
  /**
   * Get paginated list of products.
   */
  async getProducts(
    page: number = 1,
    pageSize: number = 20,
    search?: string,
  ): Promise<IApiResponse<IPaginatedResponse<IProduct>>> {
    const params = new URLSearchParams({
      page: page.toString(),
      pageSize: pageSize.toString(),
    });
    if (search) params.append('search', search);

    return apiFetch<IApiResponse<IPaginatedResponse<IProduct>>>(
      `/products?${params.toString()}`,
    );
  },

  /**
   * Get a single product by ID.
   */
  async getProduct(id: string): Promise<IApiResponse<IProduct>> {
    return apiFetch<IApiResponse<IProduct>>(`/products/${id}`);
  },

  /**
   * Create a new product.
   */
  async createProduct(
    payload: ICreateProductPayload,
  ): Promise<IApiResponse<IProduct>> {
    return apiFetch<IApiResponse<IProduct>>('/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  /**
   * Update a product by ID.
   */
  async updateProduct(
    id: string,
    payload: IUpdateProductPayload,
  ): Promise<IApiResponse<IProduct>> {
    return apiFetch<IApiResponse<IProduct>>(`/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  /**
   * Delete a product by ID.
   */
  async deleteProduct(id: string): Promise<void> {
    await apiFetch<void>(`/products/${id}`, { method: 'DELETE' });
  },

  /**
   * Bulk update products.
   */
  async bulkUpdateProducts(
    products: IBulkUpdateItem[],
  ): Promise<
    IApiResponse<{ results: IBulkUpdateResult[]; syncResult: ISyncResult }>
  > {
    return apiFetch<
      IApiResponse<{ results: IBulkUpdateResult[]; syncResult: ISyncResult }>
    >('/products/bulk-update', {
      method: 'POST',
      body: JSON.stringify({ products }),
    });
  },
};

// ==========================================
// Sync API
// ==========================================

export const syncApi = {
  /**
   * Pull products from Odoo.
   */
  async pullFromOdoo(
    page: number = 1,
    pageSize: number = 100,
  ): Promise<IApiResponse<ISyncResult>> {
    const params = new URLSearchParams({
      page: page.toString(),
      pageSize: pageSize.toString(),
    });
    return apiFetch<IApiResponse<ISyncResult>>(
      `/products/sync/pull?${params.toString()}`,
      { method: 'POST' },
    );
  },

  /**
   * Get sync operation logs.
   */
  async getSyncLogs(
    page: number = 1,
    pageSize: number = 10,
  ): Promise<IApiResponse<IPaginatedResponse<ISyncLog>>> {
    const params = new URLSearchParams({
      page: page.toString(),
      pageSize: pageSize.toString(),
    });
    return apiFetch<IApiResponse<IPaginatedResponse<ISyncLog>>>(
      `/products/sync/logs?${params.toString()}`,
    );
  },
};

// ==========================================
// Health API
// ==========================================

export const healthApi = {
  async check(): Promise<{ status: string; service: string; uptime: number }> {
    return apiFetch<{ status: string; service: string; uptime: number }>(
      '/health',
    );
  },
};
