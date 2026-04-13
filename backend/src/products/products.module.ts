/**
 * Products Module
 *
 * Encapsulates all product-related functionality:
 * - Entity registration (ProductEntity, SyncLogEntity)
 * - Service (business logic)
 * - Controller (HTTP endpoints)
 * - OdooModule dependency for integration
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProductEntity, SyncLogEntity } from './entities';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { OdooModule } from '../odoo-integration/odoo.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ProductEntity, SyncLogEntity]),
    OdooModule,
  ],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
