import { BadRequestException, ValidationPipe } from '@nestjs/common';

import { UpdateAdminCourseRequestDto } from './admin.course.mutation.dto';
import { UpdateAdminGameRequestDto } from './admin.game.mutation.dto';
import { UpdateAdminPublicGameListingRequestDto } from './admin.game-listing.mutation.dto';
import { UpdateAdminGameVersionRequestDto } from './admin.game-version.mutation.dto';
import { UpdateAdminInstitutionRequestDto } from './admin.institution.mutation.dto';
import { UpdateAdminInstructorRequestDto } from './admin.instructor.mutation.dto';
import { UpdateAdminPublisherRequestDto } from './admin.publisher.mutation.dto';
import { UpdateAdminSectionRequestDto } from './admin.section.mutation.dto';
import { UpdateAdminSectionGameListingRequestDto } from './admin.section-game-listing.mutation.dto';
import { UpdateAdminTaxonomyTermRequestDto } from './admin.taxonomy.mutation.dto';

describe('admin PATCH validation', () => {
	const pipe = new ValidationPipe({ forbidNonWhitelisted: true, transform: true, whitelist: true });

	it.each([
		[UpdateAdminCourseRequestDto, 'name'],
		[UpdateAdminPublicGameListingRequestDto, 'available'],
		[UpdateAdminGameVersionRequestDto, 'publisherVersion'],
		[UpdateAdminGameRequestDto, 'title'],
		[UpdateAdminInstitutionRequestDto, 'description'],
		[UpdateAdminInstructorRequestDto, 'sectionIdList'],
		[UpdateAdminPublisherRequestDto, 'websiteUrl'],
		[UpdateAdminSectionGameListingRequestDto, 'endAt'],
		[UpdateAdminSectionRequestDto, 'name'],
		[UpdateAdminTaxonomyTermRequestDto, 'label'],
	] as const)('rejects null for %p.%s and accepts omission', async (metatype, field) => {
		await expect(pipe.transform({ [field]: null }, { metatype, type: 'body' })).rejects.toThrow(BadRequestException);
		await expect(pipe.transform({}, { metatype, type: 'body' })).resolves.toBeInstanceOf(metatype);
	});

	it('rejects blank section names and accepts nonempty names', async () => {
		const metadata = { metatype: UpdateAdminSectionRequestDto, type: 'body' } as const;
		await expect(pipe.transform({ name: '  ' }, metadata)).rejects.toThrow(BadRequestException);
		await expect(pipe.transform({ name: 'Section A' }, metadata)).resolves.toMatchObject({ name: 'Section A' });
	});

	it('allows explicit clears for nullable fields and zero institutional prices', async () => {
		const metadata = { metatype: UpdateAdminSectionGameListingRequestDto, type: 'body' } as const;
		const price = { minorUnitAmount: 0, currency: 'USD' };
		const patch = { publishedAt: null, price: null, includedLicensePrice: price };
		await expect(pipe.transform(patch, metadata)).resolves.toMatchObject(patch);
		await expect(pipe.transform({ price }, metadata)).rejects.toThrow(BadRequestException);
		await expect(pipe.transform({ priceGroupList: [{ languageList: ['en'], price }] }, {
			metatype: UpdateAdminPublicGameListingRequestDto, type: 'body',
		})).rejects.toThrow(BadRequestException);
	});
});
