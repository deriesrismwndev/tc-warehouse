/**
 * Standard API Response Interface
 *
 * Ensures consistent response structure across all API endpoints.
 */

export interface IApiResponse<T> {
  readonly success: boolean;
  readonly data?: T;
  readonly message?: string;
  readonly error?: {
    readonly code: string;
    readonly message: string;
  };
}
