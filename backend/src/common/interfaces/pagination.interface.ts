/**
 * Paginated Response Interface
 *
 * Generic interface for paginated API responses.
 * Provides consistent pagination metadata across all endpoints.
 */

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
