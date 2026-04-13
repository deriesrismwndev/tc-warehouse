/**
 * Bulk Update Product DTO
 *
 * Validates a bulk update request containing multiple product updates.
 * Each item is identified by partNumber and updated via UpdateProductDto fields.
 */

import {
  IsArray,
  ValidateNested,
  ArrayMinSize,
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsEnum,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductUom } from '../../common/enums';

export class BulkUpdateItemDto {
  @ApiProperty({
    description: 'Part number of the product to update',
    example: 'PN-001',
  })
  @IsString()
  @IsNotEmpty({ message: 'Part number is required for each item' })
  @MaxLength(100)
  readonly partNumber!: string;

  @ApiPropertyOptional({ description: 'Updated product name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  readonly productName?: string;

  @ApiPropertyOptional({ description: 'Updated brand' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  readonly brand?: string;

  @ApiPropertyOptional({ description: 'Updated sales price' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  readonly salesPrice?: number;

  @ApiPropertyOptional({ description: 'Updated cost price' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  readonly costPrice?: number;

  @ApiPropertyOptional({
    description: 'Updated UOM',
    enum: ProductUom,
  })
  @IsOptional()
  @IsEnum(ProductUom)
  readonly uom?: ProductUom;

  @ApiPropertyOptional({ description: 'Updated description' })
  @IsOptional()
  @IsString()
  readonly description?: string;
}

export class BulkUpdateProductsDto {
  @ApiProperty({
    description: 'Array of products to update',
    type: [BulkUpdateItemDto],
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'At least one product is required for bulk update' })
  @ValidateNested({ each: true })
  @Type(() => BulkUpdateItemDto)
  readonly products!: BulkUpdateItemDto[];
}
