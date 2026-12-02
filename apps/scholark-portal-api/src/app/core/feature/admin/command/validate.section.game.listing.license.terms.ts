import { BadRequestException } from '@nestjs/common';

export function validateSectionGameListingLicenseTerms({
	licenseDurationDays,
	licenseEndAt,
	startAt,
	publishedAt,
}: {
	licenseDurationDays?: number | null;
	licenseEndAt?: Date | null;
	startAt: Date;
	publishedAt?: Date;
}): void {
	if ((licenseDurationDays == null) === (licenseEndAt == null)) {
		throw new BadRequestException('Set either a license duration in days or a fixed license end date.');
	}
	if (licenseDurationDays != null && (!Number.isInteger(licenseDurationDays) || licenseDurationDays < 1)) {
		throw new BadRequestException('License duration must be a positive whole number of days.');
	}
	if (licenseEndAt != null
		&& (!Number.isFinite(licenseEndAt.getTime()) || licenseEndAt <= startAt || (publishedAt && licenseEndAt <= publishedAt))) {
		throw new BadRequestException('The license end date must be after the listing start and publication dates.');
	}
}
