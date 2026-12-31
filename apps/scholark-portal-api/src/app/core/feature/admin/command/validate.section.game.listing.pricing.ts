import { BadRequestException } from '@nestjs/common';

import type { Money } from '../../../shared/commerce/model/money.entity';
import { SectionGameListingDesignatedPayor } from '../../education/model/section.game.listing.entity';

export function validateSectionGameListingPricing({
	designatedPayor,
	price,
	includedLicenseQuantity,
	includedLicensePrice,
	additionalLicensePrice,
}: {
	designatedPayor: SectionGameListingDesignatedPayor;
	price?: Money | null;
	includedLicenseQuantity?: number | null;
	includedLicensePrice?: Money | null;
	additionalLicensePrice?: Money | null;
}): void {
	if (designatedPayor === SectionGameListingDesignatedPayor.STUDENT) {
		if (!price || !Number.isInteger(price.minorUnitAmount) || price.minorUnitAmount <= 0) {
			throw new BadRequestException('Student-paid section game listings require a positive student price.');
		}
		if (includedLicensePrice || additionalLicensePrice) {
			throw new BadRequestException('Institution prices require an institution-paid listing.');
		}
		return;
	}

	if (price) {
		throw new BadRequestException('The student price must be cleared for an institution-paid listing.');
	}
	if (includedLicenseQuantity == null || !includedLicensePrice || !additionalLicensePrice) {
		throw new BadRequestException('Set the included license quantity, package price, and price per additional license.');
	}
	if (includedLicensePrice.currency !== additionalLicensePrice.currency) {
		throw new BadRequestException('Institution prices must use the same currency.');
	}
}
