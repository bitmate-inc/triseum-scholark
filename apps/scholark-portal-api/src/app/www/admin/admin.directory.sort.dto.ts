import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

import { adminSortKeys } from '../../core/feature/admin/query/admin.directory.sort';

export type { AdminSort } from '../../core/feature/admin/query/admin.directory.sort';

export function DirectorySort(directory: Parameters<typeof adminSortKeys>[0]) {
	const keys = adminSortKeys(directory);
	return applyDecorators(ApiPropertyOptional({ enum: keys }), IsOptional(), IsIn(keys));
}
