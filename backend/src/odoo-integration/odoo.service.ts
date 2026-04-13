/**
 * Odoo Integration Service
 *
 * Handles all communication with Odoo via XML-RPC protocol.
 *
 * Architecture Decisions:
 * - Uses XML-RPC (Odoo's native protocol) for reliable integration
 * - Sessions are cached in Redis to avoid re-authentication per request
 * - All Odoo operations are wrapped with proper error handling
 * - Follows OOP principles with clear method separation
 *
 * Authentication Flow:
 * 1. Check Redis for cached UID
 * 2. If cached UID exists, reuse it
 * 3. If not, authenticate via XML-RPC and cache the result
 */

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as xmlrpc from 'xmlrpc';
import { RedisService } from '../redis/redis.service';
import { IOdooProduct } from '../common/interfaces';
import {
  IXmlRpcClient,
  IOdooSearchReadResult,
  OdooAuthResult,
} from './odoo-xmlrpc.interface';

/** Redis key for caching Odoo UID */
const ODOO_SESSION_CACHE_KEY = 'odoo:session:uid';

/** Session TTL: 1 hour */
const ODOO_SESSION_TTL_SECONDS = 3600;

@Injectable()
export class OdooService {
  private readonly logger = new Logger(OdooService.name);

  /** XML-RPC client for /xmlrpc/2/common (authentication) */
  private readonly commonClient: IXmlRpcClient;
  /** XML-RPC client for /xmlrpc/2/object (data operations) */
  private readonly objectClient: IXmlRpcClient;

  /** Odoo connection configuration */
  private readonly odooConfig: {
    readonly host: string;
    readonly port: number;
    readonly database: string;
    readonly username: string;
    readonly password: string;
  };

  constructor(
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {
    const odooHost = this.configService.get<string>('ODOO_HOST', 'http://odoo:8069');
    const url = new URL(odooHost);

    this.odooConfig = {
      host: url.hostname,
      port: parseInt(url.port || '8069', 10),
      database: this.configService.get<string>('ODOO_DB_NAME', 'odoo_db'),
      username: this.configService.get<string>('ODOO_ADMIN_LOGIN', 'admin'),
      password: this.configService.get<string>('ODOO_ADMIN_PASSWORD', 'admin'),
    };

    // Initialize XML-RPC clients
    this.commonClient = xmlrpc.createClient({
      host: this.odooConfig.host,
      port: this.odooConfig.port,
      path: '/xmlrpc/2/common',
    });

    this.objectClient = xmlrpc.createClient({
      host: this.odooConfig.host,
      port: this.odooConfig.port,
      path: '/xmlrpc/2/object',
    });

    this.logger.log(
      `Odoo XML-RPC client initialized: ${this.odooConfig.host}:${this.odooConfig.port}`,
    );
  }

  /**
   * Authenticate with Odoo and get the user ID.
   * Uses Redis caching to avoid re-authentication on every request.
   *
   * @returns The authenticated Odoo user ID
   * @throws Error if authentication fails
   */
  async authenticate(): Promise<number> {
    // Check Redis cache first
    const cachedUid = await this.redisService.get(ODOO_SESSION_CACHE_KEY);
    if (cachedUid) {
      this.logger.debug('Using cached Odoo session UID');
      return parseInt(cachedUid, 10);
    }

    // Authenticate via XML-RPC
    this.logger.log('Authenticating with Odoo...');

    const uid = await this.xmlRpcCall<OdooAuthResult>(
      this.commonClient,
      'authenticate',
      [
        this.odooConfig.database,
        this.odooConfig.username,
        this.odooConfig.password,
        {},
      ],
    );

    if (uid === false || typeof uid !== 'number') {
      throw new Error(
        'Odoo authentication failed. Check credentials and database name.',
      );
    }

    // Cache the UID in Redis
    await this.redisService.set(
      ODOO_SESSION_CACHE_KEY,
      uid.toString(),
      ODOO_SESSION_TTL_SECONDS,
    );

    this.logger.log(`Odoo authentication successful (UID: ${uid})`);
    return uid;
  }

  /**
   * Fetch products from Odoo with pagination.
   *
   * @param page - Page number (1-indexed)
   * @param pageSize - Number of records per page
   * @returns Array of IOdooProduct
   */
  async fetchProducts(
    page: number = 1,
    pageSize: number = 100,
  ): Promise<IOdooProduct[]> {
    const uid = await this.authenticate();
    const offset = (page - 1) * pageSize;

    const fields = [
      'name',
      'list_price',
      'uom_id',
      'description',
      'part_number',
      'brand',
      'cost_price_warehouse',
    ];

    const records = await this.xmlRpcCall<IOdooSearchReadResult[]>(
      this.objectClient,
      'execute_kw',
      [
        this.odooConfig.database,
        uid,
        this.odooConfig.password,
        'product.template',
        'search_read',
        [[['part_number', '!=', false]]],
        {
          fields,
          offset,
          limit: pageSize,
          order: 'part_number ASC',
        },
      ],
    );

    if (!Array.isArray(records)) {
      this.logger.warn('Odoo returned non-array result for search_read');
      return [];
    }

    return records.map((record) => this.mapOdooRecord(record));
  }

  /**
   * Update a product in Odoo by its Odoo ID.
   *
   * @param odooId - The Odoo product template ID
   * @param data - Fields to update (in warehouse format)
   */
  async updateProduct(
    odooId: number,
    data: Record<string, unknown>,
  ): Promise<boolean> {
    const uid = await this.authenticate();

    const odooData = this.mapToOdooFields(data);

    const result = await this.xmlRpcCall<boolean>(
      this.objectClient,
      'execute_kw',
      [
        this.odooConfig.database,
        uid,
        this.odooConfig.password,
        'product.template',
        'write',
        [[odooId], odooData],
      ],
    );

    this.logger.log(`Odoo product updated: ID ${odooId}`);
    return result;
  }

  /**
   * Create a product in Odoo.
   *
   * @param data - Product data in warehouse format
   * @returns The created Odoo product ID
   */
  async createProduct(data: Record<string, unknown>): Promise<number> {
    const uid = await this.authenticate();

    const odooData = this.mapToOdooFields(data);
    odooData['type'] = 'product';

    const newId = await this.xmlRpcCall<number>(
      this.objectClient,
      'execute_kw',
      [
        this.odooConfig.database,
        uid,
        this.odooConfig.password,
        'product.template',
        'create',
        [odooData],
      ],
    );

    this.logger.log(`Odoo product created: ID ${newId}`);
    return newId;
  }

  /**
   * Get the total count of products in Odoo.
   */
  async getProductCount(): Promise<number> {
    const uid = await this.authenticate();

    const count = await this.xmlRpcCall<number>(
      this.objectClient,
      'execute_kw',
      [
        this.odooConfig.database,
        uid,
        this.odooConfig.password,
        'product.template',
        'search_count',
        [[['part_number', '!=', false]]],
      ],
    );

    return count;
  }

  /**
   * Invalidate the cached Odoo session.
   * Useful when encountering auth errors to force re-authentication.
   */
  async invalidateSession(): Promise<void> {
    await this.redisService.del(ODOO_SESSION_CACHE_KEY);
    this.logger.log('Odoo session cache invalidated');
  }

  // ==========================================
  // Private Helper Methods
  // ==========================================

  /**
   * Promise wrapper for XML-RPC method calls.
   * Converts callback-based xmlrpc API to async/await.
   */
  private xmlRpcCall<T>(
    client: IXmlRpcClient,
    method: string,
    params: unknown[],
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      client.methodCall(method, params, (error: Error | null, value: unknown) => {
        if (error) {
          this.logger.error(`XML-RPC error (${method}): ${error.message}`);
          reject(error);
        } else {
          resolve(value as T);
        }
      });
    });
  }

  /**
   * Map Odoo search_read result to IOdooProduct interface.
   */
  private mapOdooRecord(record: IOdooSearchReadResult): IOdooProduct {
    const uomName =
      Array.isArray(record.uom_id) && record.uom_id.length > 1
        ? String(record.uom_id[1])
        : 'pcs';

    return {
      odoo_id: record.id,
      part_number: record.part_number || record.x_part_number || '',
      product_name: record.name || '',
      brand: this.normalizeOdooString(
        record.brand || record.x_brand || '',
      ),
      sales_price: record.list_price || 0,
      cost_price:
        record.cost_price_warehouse ||
        record.x_cost_price_warehouse ||
        0,
      uom: this.normalizeUom(uomName),
      description: this.normalizeOdooString(record.description || ''),
    };
  }

  /**
   * Map warehouse field names to Odoo field names.
   */
  private mapToOdooFields(
    data: Record<string, unknown>,
  ): Record<string, unknown> {
    const mapped: Record<string, unknown> = {};

    const fieldMap: Record<string, string> = {
      product_name: 'name',
      sales_price: 'list_price',
      cost_price: 'cost_price_warehouse',
      part_number: 'part_number',
      brand: 'brand',
      description: 'description',
    };

    for (const [key, value] of Object.entries(data)) {
      const odooField = fieldMap[key];
      if (odooField && value !== undefined) {
        mapped[odooField] = value;
      }
    }

    return mapped;
  }

  /**
   * Normalize Odoo string values (handles `false` for empty fields).
   */
  private normalizeOdooString(value: string | false | undefined): string {
    if (value === false || value === undefined || value === null) {
      return '';
    }
    return String(value);
  }

  /**
   * Normalize UOM string from Odoo to warehouse format.
   */
  private normalizeUom(uom: string): string {
    const normalized = uom.toLowerCase().trim();
    const mapping: Record<string, string> = {
      units: 'pcs',
      unit: 'pcs',
      pieces: 'pcs',
      piece: 'pcs',
      boxes: 'box',
      dozens: 'dozen',
    };
    return mapping[normalized] || normalized;
  }
}
