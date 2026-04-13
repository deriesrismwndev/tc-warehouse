/**
 * Products Controller
 *
 * REST API endpoints for product management and Odoo synchronization.
 * All endpoints are prefixed with /api/products.
 *
 * IMPORTANT: Static routes (sync/pull, sync/logs, bulk-update)
 * MUST be declared BEFORE dynamic routes (:id) to prevent
 * NestJS from matching "sync" or "bulk-update" as a UUID parameter.
 *
 * Responsibilities:
 * - HTTP request/response handling
 * - Input validation via DTOs (automatic via ValidationPipe)
 * - Delegation to ProductsService for business logic
 * - Consistent response formatting via IApiResponse
 */

import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Query,
  Body,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';

import { ProductsService } from './products.service';
import {
  PaginationQueryDto,
  CreateProductDto,
  UpdateProductDto,
  BulkUpdateProductsDto,
} from './dto';
import {
  IApiResponse,
  IPaginatedResponse,
  IProduct,
  IBulkUpdateResult,
  ISyncResult,
} from '../common/interfaces';
import { SyncLogEntity } from './entities';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  private readonly logger = new Logger(ProductsController.name);

  constructor(private readonly productsService: ProductsService) {}

  // ========================================================
  // STATIC ROUTES — Must be declared BEFORE :id routes
  // ========================================================

  /**
   * POST /api/products/bulk-update
   * Bulk update products and push changes to Odoo.
   */
  @Post('bulk-update')
  @ApiOperation({ summary: 'Bulk update products (read existing, then update)' })
  @ApiResponse({ status: 200, description: 'Bulk update result' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async bulkUpdate(
    @Body() dto: BulkUpdateProductsDto,
  ): Promise<IApiResponse<{ results: IBulkUpdateResult[]; syncResult: ISyncResult }>> {
    this.logger.log(`Bulk update requested for ${dto.products.length} products`);
    const result = await this.productsService.bulkUpdate(dto.products);
    return {
      success: true,
      data: result,
      message: `Bulk update completed: ${result.syncResult.successCount} succeeded, ${result.syncResult.errorCount} failed`,
    };
  }

  /**
   * POST /api/products/sync/pull
   * Pull latest products from Odoo to local database.
   */
  @Post('sync/pull')
  @ApiOperation({ summary: 'Pull products from Odoo' })
  @ApiResponse({ status: 200, description: 'Sync result' })
  async syncFromOdoo(
    @Query() query: PaginationQueryDto,
  ): Promise<IApiResponse<ISyncResult>> {
    this.logger.log('Initiating sync pull from Odoo');
    const result = await this.productsService.syncFromOdoo(
      query.page,
      query.pageSize,
    );
    return {
      success: true,
      data: result,
      message: `Sync completed: ${result.successCount} products synced`,
    };
  }

  /**
   * GET /api/products/sync/logs
   * Get sync operation audit logs.
   */
  @Get('sync/logs')
  @ApiOperation({ summary: 'Get sync operation logs' })
  @ApiResponse({ status: 200, description: 'Paginated sync logs' })
  async getSyncLogs(
    @Query() query: PaginationQueryDto,
  ): Promise<IApiResponse<IPaginatedResponse<SyncLogEntity>>> {
    const result = await this.productsService.getSyncLogs(
      query.page,
      query.pageSize,
    );
    return {
      success: true,
      data: result,
    };
  }

  // ========================================================
  // COLLECTION ROUTES
  // ========================================================

  /**
   * GET /api/products
   * List products with pagination and search.
   */
  @Get()
  @ApiOperation({ summary: 'List products with pagination' })
  @ApiResponse({ status: 200, description: 'Paginated product list' })
  async findAll(
    @Query() query: PaginationQueryDto,
  ): Promise<IApiResponse<IPaginatedResponse<IProduct>>> {
    const result = await this.productsService.findAll(
      query.page,
      query.pageSize,
      query.search,
    );

    return {
      success: true,
      data: result,
    };
  }

  /**
   * POST /api/products
   * Create a new product.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new product' })
  @ApiResponse({ status: 201, description: 'Product created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 409, description: 'Duplicate part number' })
  async create(
    @Body() dto: CreateProductDto,
  ): Promise<IApiResponse<IProduct>> {
    const product = await this.productsService.create(dto);
    return {
      success: true,
      data: product,
      message: 'Product created successfully',
    };
  }

  // ========================================================
  // PARAMETERIZED ROUTES — Must come AFTER static routes
  // ========================================================

  /**
   * GET /api/products/:id
   * Get a single product by UUID.
   */
  @Get(':id')
  @ApiOperation({ summary: 'Get product by ID' })
  @ApiParam({ name: 'id', description: 'Product UUID' })
  @ApiResponse({ status: 200, description: 'Product found' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<IApiResponse<IProduct>> {
    const product = await this.productsService.findById(id);
    return {
      success: true,
      data: product,
    };
  }

  /**
   * PUT /api/products/:id
   * Update an existing product.
   */
  @Put(':id')
  @ApiOperation({ summary: 'Update product by ID' })
  @ApiParam({ name: 'id', description: 'Product UUID' })
  @ApiResponse({ status: 200, description: 'Product updated' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
  ): Promise<IApiResponse<IProduct>> {
    const product = await this.productsService.update(id, dto);
    return {
      success: true,
      data: product,
      message: 'Product updated successfully',
    };
  }

  /**
   * DELETE /api/products/:id
   * Delete a product by UUID.
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete product by ID' })
  @ApiParam({ name: 'id', description: 'Product UUID' })
  @ApiResponse({ status: 204, description: 'Product deleted' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.productsService.delete(id);
  }
}
