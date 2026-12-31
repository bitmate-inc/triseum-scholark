import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
	IsInt,
	IsOptional,
	Max,
	Min
} from 'class-validator';

export class PortalListQueryDto {

	@ApiPropertyOptional({ minimum: 1, maximum: 50, description: 'Omit both parameters to request the full list.' })
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	@Max(50)
	limit?: number;

	@ApiPropertyOptional({ minimum: 0, maximum: 1_000_000 })
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(0)
	@Max(1_000_000)
	offset?: number;

	get page() {
		return this.limit === undefined && this.offset === undefined
			? undefined
			: { limit: this.limit ?? 50, offset: this.offset ?? 0 };
	}

}

export class PortalListResponseDto {

	@ApiPropertyOptional({ description: 'Total matching records when pagination is requested.' })
	totalItemCount?: number;

}
