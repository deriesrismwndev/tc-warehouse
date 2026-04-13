/**
 * Products Service
 *
 * Core business logic for product operations.
 * Responsible for:
 * - Local CRUD operations on the warehouse database
 * - Coordination with OdooService for sync operations
 * - Audit logging via SyncLogEntity
 *
 * Follows Single Responsibility Principle - handles only product data operations.
 * Odoo communication is delegated to OdooService via Dependency Injection.
 */

import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';

import { ProductEntity, SyncLogEntity } from './entities';
import { CreateProductDto, UpdateProductDto, BulkUpdateItemDto } from './dto';
import { OdooService } from '../odoo-integration/odoo.service';
import {
  IPaginatedResponse,
  IProduct,
  IBulkUpdateResult,
  ISyncResult,
  IOdooProduct,
} from '../common/interfaces';
import { ProductUom, SyncDirection, SyncStatus } from '../common/enums';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    @InjectRepository(ProductEntity)
    private readonly productRepository: Repository<ProductEntity>,

    @InjectRepository(SyncLogEntity)
    private readonly syncLogRepository: Repository<SyncLogEntity>,

    private readonly odooService: OdooService,
  ) {}

  /**
   * Retrieve paginated list of products from local database.
   *
   * @param page - Page number (1-indexed)
   * @param pageSize - Number of items per page
   * @param search - Optional search term for product name or part number
   */
  async findAll(
    page: number,
    pageSize: number,
    search?: string,
  ): Promise<IPaginatedResponse<IProduct>> {
    const skip = (page - 1) * pageSize;

    const whereCondition = search
      ? [
          { productName: ILike(`%${search}%`) },
          { partNumber: ILike(`%${search}%`) },
          { brand: ILike(`%${search}%`) },
        ]
      : undefined;

    const [products, totalItems] = await this.productRepository.findAndCount({
      where: whereCondition,
      order: { partNumber: 'ASC' },
      skip,
      take: pageSize,
    });

    const totalPages = Math.ceil(totalItems / pageSize);

    return {
      data: products.map((p) => this.mapEntityToInterface(p)),
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages,
      },
    };
  }

  /**
   * Find a single product by its UUID.
   */
  async findById(id: string): Promise<IProduct> {
    const product = await this.productRepository.findOne({ where: { id } });
    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }
    return this.mapEntityToInterface(product);
  }

  /**
   * Find a product by its part number.
   */
  async findByPartNumber(partNumber: string): Promise<IProduct | null> {
    const product = await this.productRepository.findOne({
      where: { partNumber },
    });
    return product ? this.mapEntityToInterface(product) : null;
  }

  /**
   * Create a new product in the local database.
   */
  async create(dto: CreateProductDto): Promise<IProduct> {
    // Check for duplicate part number
    const existing = await this.productRepository.findOne({
      where: { partNumber: dto.partNumber },
    });
    if (existing) {
      throw new ConflictException(
        `Product with part number '${dto.partNumber}' already exists`,
      );
    }

    const product = this.productRepository.create({
      partNumber: dto.partNumber,
      productName: dto.productName,
      brand: dto.brand || null,
      salesPrice: dto.salesPrice || 0,
      costPrice: dto.costPrice || 0,
      uom: dto.uom || ProductUom.PCS,
      description: dto.description || null,
    });

    const saved = await this.productRepository.save(product);
    this.logger.log(`Product created: ${saved.partNumber} (${saved.id})`);
    return this.mapEntityToInterface(saved);
  }

  /**
   * Update an existing product by UUID.
   */
  async update(id: string, dto: UpdateProductDto): Promise<IProduct> {
    const product = await this.productRepository.findOne({ where: { id } });
    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    // Only update fields that are provided
    if (dto.productName !== undefined) product.productName = dto.productName;
    if (dto.brand !== undefined) product.brand = dto.brand;
    if (dto.salesPrice !== undefined) product.salesPrice = dto.salesPrice;
    if (dto.costPrice !== undefined) product.costPrice = dto.costPrice;
    if (dto.uom !== undefined) product.uom = dto.uom;
    if (dto.description !== undefined) product.description = dto.description;

    const saved = await this.productRepository.save(product);
    this.logger.log(`Product updated: ${saved.partNumber} (${saved.id})`);
    return this.mapEntityToInterface(saved);
  }

  /**
   * Delete a product by UUID.
   */
  async delete(id: string): Promise<void> {
    const product = await this.productRepository.findOne({ where: { id } });
    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }
    await this.productRepository.remove(product);
    this.logger.log(`Product deleted: ${product.partNumber}`);
  }

  /**
   * Bulk update products locally and push changes to Odoo.
   *
   * Flow:
   * 1. Read existing data by part_number
   * 2. If exists, perform update
   * 3. Push updates to Odoo
   * 4. Log sync operation
   */
  async bulkUpdate(
    items: BulkUpdateItemDto[],
  ): Promise<{ results: IBulkUpdateResult[]; syncResult: ISyncResult }> {
    const results: IBulkUpdateResult[] = [];
    const syncLog = this.syncLogRepository.create({
      direction: SyncDirection.PUSH,
      status: SyncStatus.IN_PROGRESS,
      totalRecords: items.length,
      startedAt: new Date(),
    });
    await this.syncLogRepository.save(syncLog);

    const odooUpdatePayload: Array<{
      partNumber: string;
      odooId: number;
      data: Record<string, unknown>;
    }> = [];

    for (const item of items) {
      try {
        const existing = await this.productRepository.findOne({
          where: { partNumber: item.partNumber },
        });

        if (!existing) {
          results.push({
            partNumber: item.partNumber,
            status: 'error',
            message: `Product with part number '${item.partNumber}' not found`,
          });
          continue;
        }

        // Apply updates
        if (item.productName !== undefined)
          existing.productName = item.productName;
        if (item.brand !== undefined) existing.brand = item.brand;
        if (item.salesPrice !== undefined) existing.salesPrice = item.salesPrice;
        if (item.costPrice !== undefined) existing.costPrice = item.costPrice;
        if (item.uom !== undefined) existing.uom = item.uom;
        if (item.description !== undefined)
          existing.description = item.description;

        await this.productRepository.save(existing);

        // Prepare Odoo update payload
        if (existing.odooId) {
          odooUpdatePayload.push({
            partNumber: existing.partNumber,
            odooId: existing.odooId,
            data: this.buildOdooUpdateData(item),
          });
        }

        results.push({
          partNumber: item.partNumber,
          status: 'updated',
          message: 'Updated successfully',
          odooId: existing.odooId ?? undefined,
        });
      } catch (error: unknown) {
        const errMsg =
          error instanceof Error ? error.message : 'Unknown error';
        results.push({
          partNumber: item.partNumber,
          status: 'error',
          message: errMsg,
        });
      }
    }

    // Push updates to Odoo
    let syncResult: ISyncResult;
    if (odooUpdatePayload.length > 0) {
      syncResult = await this.pushUpdatesToOdoo(odooUpdatePayload);
    } else {
      syncResult = {
        direction: 'push',
        totalRecords: items.length,
        successCount: results.filter((r) => r.status === 'updated').length,
        errorCount: results.filter((r) => r.status === 'error').length,
        errors: results
          .filter((r) => r.status === 'error')
          .map((r) => ({ partNumber: r.partNumber, error: r.message })),
        syncedAt: new Date(),
      };
    }

    // Update sync log
    syncLog.status =
      syncResult.errorCount === 0
        ? SyncStatus.COMPLETED
        : SyncStatus.FAILED;
    syncLog.successCount = syncResult.successCount;
    syncLog.errorCount = syncResult.errorCount;
    syncLog.completedAt = new Date();
    if (syncResult.errors.length > 0) {
      syncLog.errorDetails = syncResult.errors.map((e) => ({
        partNumber: e.partNumber,
        error: e.error,
      }));
    }
    await this.syncLogRepository.save(syncLog);

    return { results, syncResult };
  }

  /**
   * Pull products from Odoo and sync to local database.
   *
   * Flow:
   * 1. Authenticate with Odoo (session cached in Redis)
   * 2. Fetch products from Odoo via XML-RPC
   * 3. Upsert into local database (match by odoo_id or part_number)
   * 4. Log sync operation
   */
  async syncFromOdoo(
    page: number = 1,
    pageSize: number = 100,
  ): Promise<ISyncResult> {
    const syncLog = this.syncLogRepository.create({
      direction: SyncDirection.PULL,
      status: SyncStatus.IN_PROGRESS,
      startedAt: new Date(),
    });
    await this.syncLogRepository.save(syncLog);

    try {
      const odooProducts = await this.odooService.fetchProducts(page, pageSize);
      syncLog.totalRecords = odooProducts.length;

      let successCount = 0;
      let errorCount = 0;
      const errors: Array<{ partNumber: string; error: string }> = [];

      for (const odooProduct of odooProducts) {
        try {
          await this.upsertFromOdoo(odooProduct);
          successCount++;
        } catch (error: unknown) {
          errorCount++;
          const errMsg =
            error instanceof Error ? error.message : 'Unknown error';
          errors.push({
            partNumber: odooProduct.part_number,
            error: errMsg,
          });
        }
      }

      // Update sync log
      syncLog.status = SyncStatus.COMPLETED;
      syncLog.successCount = successCount;
      syncLog.errorCount = errorCount;
      syncLog.completedAt = new Date();
      if (errors.length > 0) {
        syncLog.errorDetails = errors.map((e) => ({
          partNumber: e.partNumber,
          error: e.error,
        }));
      }
      await this.syncLogRepository.save(syncLog);

      const result: ISyncResult = {
        direction: 'pull',
        totalRecords: odooProducts.length,
        successCount,
        errorCount,
        errors,
        syncedAt: new Date(),
      };

      this.logger.log(
        `Sync from Odoo completed: ${successCount} synced, ${errorCount} errors`,
      );

      return result;
    } catch (error: unknown) {
      syncLog.status = SyncStatus.FAILED;
      syncLog.completedAt = new Date();
      const errMsg =
        error instanceof Error ? error.message : 'Unknown error';
      syncLog.errorDetails = [{ error: errMsg }];
      await this.syncLogRepository.save(syncLog);

      this.logger.error(`Sync from Odoo failed: ${errMsg}`);
      throw error;
    }
  }

  /**
   * Get sync operation logs with pagination.
   */
  async getSyncLogs(
    page: number,
    pageSize: number,
  ): Promise<IPaginatedResponse<SyncLogEntity>> {
    const skip = (page - 1) * pageSize;
    const [logs, totalItems] = await this.syncLogRepository.findAndCount({
      order: { createdAt: 'DESC' },
      skip,
      take: pageSize,
    });

    return {
      data: logs,
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages: Math.ceil(totalItems / pageSize),
      },
    };
  }

  // ==========================================
  // Private Helper Methods
  // ==========================================

  /**
   * Upsert a product from Odoo data into the local database.
   * Matches by odoo_id first, then by part_number.
   */
  private async upsertFromOdoo(odooProduct: IOdooProduct): Promise<void> {
    let existing = await this.productRepository.findOne({
      where: { odooId: odooProduct.odoo_id },
    });

    if (!existing) {
      existing = await this.productRepository.findOne({
        where: { partNumber: odooProduct.part_number },
      });
    }

    const uom = this.mapOdooUom(odooProduct.uom);

    if (existing) {
      existing.odooId = odooProduct.odoo_id;
      existing.productName = odooProduct.product_name;
      existing.brand = odooProduct.brand || null;
      existing.salesPrice = odooProduct.sales_price;
      existing.costPrice = odooProduct.cost_price;
      existing.uom = uom;
      existing.description = odooProduct.description || null;
      existing.lastSyncedAt = new Date();
      await this.productRepository.save(existing);
    } else {
      const newProduct = this.productRepository.create({
        odooId: odooProduct.odoo_id,
        partNumber: odooProduct.part_number,
        productName: odooProduct.product_name,
        brand: odooProduct.brand || null,
        salesPrice: odooProduct.sales_price,
        costPrice: odooProduct.cost_price,
        uom,
        description: odooProduct.description || null,
        lastSyncedAt: new Date(),
      });
      await this.productRepository.save(newProduct);
    }
  }

  /**
   * Push product updates to Odoo via XML-RPC.
   */
  private async pushUpdatesToOdoo(
    payload: Array<{
      partNumber: string;
      odooId: number;
      data: Record<string, unknown>;
    }>,
  ): Promise<ISyncResult> {
    let successCount = 0;
    let errorCount = 0;
    const errors: Array<{ partNumber: string; error: string }> = [];

    for (const item of payload) {
      try {
        await this.odooService.updateProduct(item.odooId, item.data);
        successCount++;
      } catch (error: unknown) {
        errorCount++;
        const errMsg =
          error instanceof Error ? error.message : 'Unknown error';
        errors.push({ partNumber: item.partNumber, error: errMsg });
      }
    }

    return {
      direction: 'push',
      totalRecords: payload.length,
      successCount,
      errorCount,
      errors,
      syncedAt: new Date(),
    };
  }

  /**
   * Build Odoo-compatible update data from a BulkUpdateItemDto.
   */
  private buildOdooUpdateData(
    item: BulkUpdateItemDto,
  ): Record<string, unknown> {
    const data: Record<string, unknown> = {};
    if (item.productName !== undefined) data['product_name'] = item.productName;
    if (item.brand !== undefined) data['brand'] = item.brand;
    if (item.salesPrice !== undefined) data['sales_price'] = item.salesPrice;
    if (item.costPrice !== undefined) data['cost_price'] = item.costPrice;
    if (item.uom !== undefined) data['uom'] = item.uom;
    if (item.description !== undefined) data['description'] = item.description;
    return data;
  }

  /**
   * Map Odoo UOM string to ProductUom enum.
   */
  private mapOdooUom(uom: string): ProductUom {
    const normalized = uom.toLowerCase().trim();
    const mapping: Record<string, ProductUom> = {
      pcs: ProductUom.PCS,
      unit: ProductUom.PCS,
      units: ProductUom.PCS,
      piece: ProductUom.PCS,
      pieces: ProductUom.PCS,
      box: ProductUom.BOX,
      boxes: ProductUom.BOX,
      dozen: ProductUom.DOZEN,
      dozens: ProductUom.DOZEN,
    };
    return mapping[normalized] || ProductUom.PCS;
  }

  /**
   * Map ProductEntity to IProduct interface.
   */
  private mapEntityToInterface(entity: ProductEntity): IProduct {
    return {
      id: entity.id,
      odooId: entity.odooId,
      partNumber: entity.partNumber,
      productName: entity.productName,
      brand: entity.brand,
      salesPrice: entity.salesPrice,
      costPrice: entity.costPrice,
      uom: entity.uom,
      description: entity.description,
      lastSyncedAt: entity.lastSyncedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
