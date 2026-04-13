/**
 * Create Product DTO
 *
 * Validates incoming data for product creation.
 * Enforces required fields and data type constraints.
 */

import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsEnum,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductUom } from '../../common/enums';

export class CreateProductDto {
  @ApiProperty({
    description: 'Unique part number identifier',
    example: 'PN-001',
  })
  @IsString()
  @IsNotEmpty({ message: 'Part number is required' })
  @MaxLength(100)
  readonly partNumber!: string;

  @ApiProperty({
    description: 'Product display name',
    example: 'Widget Pro X',
  })
  @IsString()
  @IsNotEmpty({ message: 'Product name is required' })
  @MaxLength(255)
  readonly productName!: string;

  @ApiPropertyOptional({ description: 'Product brand', example: 'BrandCo' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  readonly brand?: string;

  @ApiPropertyOptional({
    description: 'Sales price in Rupiah (2 decimals)',
    example: 150000.0,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Sales price cannot be negative' })
  readonly salesPrice?: number;

  @ApiPropertyOptional({
    description: 'Cost price (2 decimals)',
    example: 100000.0,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Cost price cannot be negative' })
  readonly costPrice?: number;

  @ApiPropertyOptional({
    description: 'Unit of measurement',
    enum: ProductUom,
    default: ProductUom.PCS,
  })
  @IsOptional()
  @IsEnum(ProductUom, {
    message: 'UOM must be one of: pcs, box, dozen',
  })
  readonly uom?: ProductUom;

  @ApiPropertyOptional({ description: 'Product description' })
  @IsOptional()
  @IsString()
  readonly description?: string;
}
