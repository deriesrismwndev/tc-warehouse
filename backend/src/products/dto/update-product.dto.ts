/**
 * Update Product DTO
 *
 * All fields are optional for partial updates.
 * Validates data types and constraints when fields are provided.
 */

import {
  IsString,
  IsOptional,
  IsNumber,
  IsEnum,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ProductUom } from '../../common/enums';

export class UpdateProductDto {
  @ApiPropertyOptional({
    description: 'Product display name',
    example: 'Widget Pro X v2',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  readonly productName?: string;

  @ApiPropertyOptional({ description: 'Product brand', example: 'BrandCo' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  readonly brand?: string;

  @ApiPropertyOptional({
    description: 'Sales price in Rupiah (2 decimals)',
    example: 175000.0,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  readonly salesPrice?: number;

  @ApiPropertyOptional({
    description: 'Cost price (2 decimals)',
    example: 120000.0,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  readonly costPrice?: number;

  @ApiPropertyOptional({
    description: 'Unit of measurement',
    enum: ProductUom,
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
