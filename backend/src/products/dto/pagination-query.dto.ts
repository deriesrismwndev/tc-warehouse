/**
 * Pagination Query DTO
 *
 * Validates and transforms pagination query parameters.
 * Uses 'pageSize' (not 'limit') per project requirements.
 */

import { IsOptional, IsInt, Min, Max, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Page number (1-indexed)', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  readonly page: number = 1;

  @ApiPropertyOptional({
    description: 'Number of items per page',
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  readonly pageSize: number = 20;

  @ApiPropertyOptional({ description: 'Search term for filtering by name or part number' })
  @IsOptional()
  @IsString()
  readonly search?: string;
}
