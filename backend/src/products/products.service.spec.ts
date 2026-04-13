/**
 * Products Service Unit Tests
 *
 * Tests the core product business logic in isolation
 * using NestJS testing utilities and mocked repositories.
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, ObjectLiteral } from 'typeorm';
import { NotFoundException, ConflictException } from '@nestjs/common';

import { ProductsService } from './products.service';
import { ProductEntity, SyncLogEntity } from './entities';
import { OdooService } from '../odoo-integration/odoo.service';
import { ProductUom } from '../common/enums';

// --- Mock Factories ---

const createMockProduct = (overrides: Partial<ProductEntity> = {}): ProductEntity => ({
  id: 'test-uuid-1',
  odooId: null,
  partNumber: 'PN-001',
  productName: 'Test Widget',
  brand: 'TestBrand',
  salesPrice: 150000,
  costPrice: 100000,
  uom: ProductUom.PCS,
  description: 'A test product',
  lastSyncedAt: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  ...overrides,
});

type MockRepository<T extends ObjectLiteral> = Partial<Record<keyof Repository<T>, jest.Mock>>;

const createMockRepository = <T extends ObjectLiteral>(): MockRepository<T> => ({
  findOne: jest.fn(),
  findAndCount: jest.fn(),
  find: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  remove: jest.fn(),
});

const createMockOdooService = (): Partial<Record<keyof OdooService, jest.Mock>> => ({
  authenticate: jest.fn(),
  fetchProducts: jest.fn(),
  updateProduct: jest.fn(),
  createProduct: jest.fn(),
  getProductCount: jest.fn(),
});

describe('ProductsService', () => {
  let service: ProductsService;
  let productRepo: MockRepository<ProductEntity>;
  let syncLogRepo: MockRepository<SyncLogEntity>;
  let odooService: Partial<Record<keyof OdooService, jest.Mock>>;

  beforeEach(async () => {
    productRepo = createMockRepository<ProductEntity>();
    syncLogRepo = createMockRepository<SyncLogEntity>();
    odooService = createMockOdooService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: getRepositoryToken(ProductEntity),
          useValue: productRepo,
        },
        {
          provide: getRepositoryToken(SyncLogEntity),
          useValue: syncLogRepo,
        },
        {
          provide: OdooService,
          useValue: odooService,
        },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  // --- findAll ---
  describe('findAll', () => {
    it('should return paginated products', async () => {
      const mockProducts = [createMockProduct()];
      productRepo.findAndCount!.mockResolvedValue([mockProducts, 1]);

      const result = await service.findAll(1, 20);

      expect(result.data).toHaveLength(1);
      expect(result.pagination.totalItems).toBe(1);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.pageSize).toBe(20);
      expect(result.pagination.totalPages).toBe(1);
    });

    it('should apply search filter when provided', async () => {
      productRepo.findAndCount!.mockResolvedValue([[], 0]);

      await service.findAll(1, 20, 'widget');

      expect(productRepo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.arrayContaining([
            expect.objectContaining({ productName: expect.anything() }),
          ]),
        }),
      );
    });
  });

  // --- findById ---
  describe('findById', () => {
    it('should return a product when found', async () => {
      const mockProduct = createMockProduct();
      productRepo.findOne!.mockResolvedValue(mockProduct);

      const result = await service.findById('test-uuid-1');

      expect(result.id).toBe('test-uuid-1');
      expect(result.partNumber).toBe('PN-001');
    });

    it('should throw NotFoundException when product not found', async () => {
      productRepo.findOne!.mockResolvedValue(null);

      await expect(service.findById('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // --- create ---
  describe('create', () => {
    it('should create a new product successfully', async () => {
      const mockProduct = createMockProduct();
      productRepo.findOne!.mockResolvedValue(null); // no duplicate
      productRepo.create!.mockReturnValue(mockProduct);
      productRepo.save!.mockResolvedValue(mockProduct);

      const result = await service.create({
        partNumber: 'PN-001',
        productName: 'Test Widget',
      });

      expect(result.partNumber).toBe('PN-001');
      expect(productRepo.create).toHaveBeenCalled();
      expect(productRepo.save).toHaveBeenCalled();
    });

    it('should throw ConflictException on duplicate part number', async () => {
      productRepo.findOne!.mockResolvedValue(createMockProduct());

      await expect(
        service.create({
          partNumber: 'PN-001',
          productName: 'Duplicate',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  // --- update ---
  describe('update', () => {
    it('should update an existing product', async () => {
      const existing = createMockProduct();
      const updated = { ...existing, productName: 'Updated Name' };
      productRepo.findOne!.mockResolvedValue(existing);
      productRepo.save!.mockResolvedValue(updated);

      const result = await service.update('test-uuid-1', {
        productName: 'Updated Name',
      });

      expect(result.productName).toBe('Updated Name');
    });

    it('should throw NotFoundException for non-existent product', async () => {
      productRepo.findOne!.mockResolvedValue(null);

      await expect(
        service.update('nonexistent', { productName: 'New' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // --- delete ---
  describe('delete', () => {
    it('should delete an existing product', async () => {
      const mockProduct = createMockProduct();
      productRepo.findOne!.mockResolvedValue(mockProduct);
      productRepo.remove!.mockResolvedValue(mockProduct);

      await service.delete('test-uuid-1');

      expect(productRepo.remove).toHaveBeenCalledWith(mockProduct);
    });

    it('should throw NotFoundException for non-existent product', async () => {
      productRepo.findOne!.mockResolvedValue(null);

      await expect(service.delete('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // --- bulkUpdate ---
  describe('bulkUpdate', () => {
    it('should update existing products and return results', async () => {
      const existing = createMockProduct({ odooId: 42 });
      productRepo.findOne!.mockResolvedValue(existing);
      productRepo.save!.mockResolvedValue(existing);
      syncLogRepo.create!.mockReturnValue({ id: 'log-1' });
      syncLogRepo.save!.mockResolvedValue({ id: 'log-1' });
      odooService.updateProduct!.mockResolvedValue(true);

      const result = await service.bulkUpdate([
        { partNumber: 'PN-001', productName: 'Bulk Updated' },
      ]);

      expect(result.results).toHaveLength(1);
      expect(result.results[0].status).toBe('updated');
    });

    it('should return error for non-existent part number', async () => {
      productRepo.findOne!.mockResolvedValue(null);
      syncLogRepo.create!.mockReturnValue({ id: 'log-1' });
      syncLogRepo.save!.mockResolvedValue({ id: 'log-1' });

      const result = await service.bulkUpdate([
        { partNumber: 'NONEXISTENT', productName: 'Will Fail' },
      ]);

      expect(result.results[0].status).toBe('error');
    });
  });
});
