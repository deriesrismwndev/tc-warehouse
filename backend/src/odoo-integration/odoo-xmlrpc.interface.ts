/**
 * Odoo XML-RPC Client Interface
 *
 * Type definitions for the xmlrpc library used to communicate with Odoo.
 * Since the xmlrpc package lacks TypeScript declarations,
 * we define the minimal interface needed.
 */

export interface IXmlRpcClient {
  methodCall(
    method: string,
    params: unknown[],
    callback: (error: Error | null, value: unknown) => void,
  ): void;
}

export interface IXmlRpcClientFactory {
  createClient(options: { host: string; port: number; path: string }): IXmlRpcClient;
}

/**
 * Odoo XML-RPC method call response types
 */
export interface IOdooSearchReadResult {
  id: number;
  name: string;
  list_price: number;
  x_part_number?: string;
  x_brand?: string;
  x_cost_price_warehouse?: number;
  uom_id: [number, string];
  description?: string | false;
  part_number?: string;
  brand?: string | false;
  cost_price_warehouse?: number;
}

/**
 * Odoo authentication response
 */
export type OdooAuthResult = number | false;
