import { LockMode } from '@mikro-orm/core';
import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { Currency } from '../../../shared/commerce/model/currency';
import { Section } from '../../education/model/section.entity';
import { SectionGameListing, SectionGameListingDesignatedPayor } from '../../education/model/section.game.listing.entity';
import { SectionGameListingRepository } from '../../education/repository/section.game.listing.repository';
import { SectionRepository } from '../../education/repository/section.repository';
import { isGameVersionSupported } from '../../game/model/game.version.entity';
import { listingWindowsOverlap } from '../../game/model/listing.window.util';
import { GameCustomizationRepository } from '../../game/repository/game.customization.repository';
import { GameVersionRepository } from '../../game/repository/game.version.repository';
import { resolveSectionListingCourse } from './resolve.section.listing.course';
import { validateSectionGameListingLicenseTerms } from './validate.section.game.listing.license.terms';
import { validateSectionGameListingPricing } from './validate.section.game.listing.pricing';

export interface UpdateAdminSectionGameListingCommandData {
	expectedRevision?: number;
	sectionId?: string;
	courseId?: string;
	customizationId?: string | null;
	designatedPayor?: SectionGameListingDesignatedPayor;
	endAt?: Date;
	gameVersionId?: string;
	includedLicenseQuantity?: number | null;
	licenseDurationDays?: number | null;
	licenseEndAt?: Date | null;
	price?: { currency: Currency; minorUnitAmount: number } | null;
	includedLicensePrice?: { currency: Currency; minorUnitAmount: number } | null;
	additionalLicensePrice?: { currency: Currency; minorUnitAmount: number } | null;
	publishedAt?: Date | null;
	startAt?: Date;
}

@Injectable()
export class UpdateAdminSectionGameListingCommand {

	constructor(
		private readonly sectionGameListingRepository: SectionGameListingRepository,
		private readonly sectionRepository: SectionRepository,
		private readonly gameVersionRepository: GameVersionRepository,
		private readonly gameCustomizationRepository: GameCustomizationRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
	) {}

	async execute(id: string, data: UpdateAdminSectionGameListingCommandData): Promise<SectionGameListing> {
		if (Object.entries(data).every(([key, value]) => key === 'expectedRevision' || value === undefined)) {
			throw new BadRequestException('At least one section game listing field must be provided.');
		}
		return this.unitOfWork.transactional(async () => {
			const sectionGameListing = await this.sectionGameListingRepository.findOneBy({ id }, {
				lockMode: LockMode.PESSIMISTIC_WRITE,
				relations: { section: true, course: true, gameVersion: true, customization: true },
			});
			if (!sectionGameListing || sectionGameListing.revisionOf) {
				throw new NotFoundException('Section game listing not found.');
			}
			if (data.expectedRevision !== undefined && data.expectedRevision !== sectionGameListing.editRevision) {
				throw new ConflictException('This record changed while you were editing. Reload it and try again.');
			}
			const sectionIdList = [sectionGameListing.section.id!, data.sectionId ?? sectionGameListing.section.id!]
				.filter((sectionId, index, list) => list.indexOf(sectionId) === index)
				.sort();
			const lockedSectionById = new Map<string, Section>();
			for (const sectionId of sectionIdList) {
				const section = await this.sectionRepository.findOneBy({ id: sectionId }, { lockMode: LockMode.PESSIMISTIC_WRITE, relations: { courseList: true } });
				if (!section) {
					throw new NotFoundException('Section not found.');
				}
				lockedSectionById.set(sectionId, section);
			}

			const section = lockedSectionById.get(data.sectionId ?? sectionGameListing.section.id!)!;
			const gameVersion = data.gameVersionId
				? await this.gameVersionRepository.findOneBy({ id: data.gameVersionId })
				: sectionGameListing.gameVersion;
			if (!gameVersion) {
				throw new NotFoundException('Game version not found.');
			}
			const sectionChanged = section.id !== sectionGameListing.section.id;
			const versionChanged = gameVersion.id !== sectionGameListing.gameVersion.id;
			const startAt = data.startAt ?? sectionGameListing.startAt;
			const startChanged = startAt.getTime() !== sectionGameListing.startAt.getTime();
			const publishing = data.publishedAt && data.publishedAt.getTime() !== sectionGameListing.publishedAt?.getTime();
			if ((sectionChanged || versionChanged || startChanged || publishing)
				&& (!isGameVersionSupported(gameVersion) || !isGameVersionSupported(gameVersion, startAt)
					|| (data.publishedAt && !isGameVersionSupported(gameVersion, data.publishedAt)))) {
				throw new BadRequestException('Game version support must cover the assignment start.');
			}
			const customization = Object.prototype.hasOwnProperty.call(data, 'customizationId')
				? data.customizationId
					? (await this.gameCustomizationRepository.findOneBy({ id: data.customizationId })) ?? undefined
					: undefined
				: sectionGameListing.customization;
			if (data.customizationId && !customization) {
				throw new NotFoundException('Game customization not found.');
			}
			if (customization && customization.gameVersion.id !== gameVersion.id) {
				throw new BadRequestException('Customization must match the selected game version.');
			}
			const listingPublicationDate = Object.prototype.hasOwnProperty.call(data, 'publishedAt')
				? data.publishedAt ?? undefined
				: sectionGameListing.publishedAt;
			if ((publishing || (versionChanged && listingPublicationDate)) && !gameVersion.runUrl) {
				throw new BadRequestException('The game version needs a browser runtime before publishing this listing.');
			}
			if (customization && listingPublicationDate && !customization.isPublished(listingPublicationDate)) {
				throw new BadRequestException('Customization must be published before the listing.');
			}

			const licenseDurationDays = data.licenseDurationDays === undefined
				? (data.licenseEndAt != null ? null : sectionGameListing.licenseDurationDays)
				: data.licenseDurationDays;
			const licenseEndAt = data.licenseEndAt === undefined
				? (data.licenseDurationDays != null ? null : sectionGameListing.licenseEndAt)
				: data.licenseEndAt;
			validateSectionGameListingLicenseTerms({ licenseDurationDays, licenseEndAt, startAt, publishedAt: listingPublicationDate });
			const endAt = data.endAt ?? sectionGameListing.endAt;
			if (endAt.getTime() <= startAt.getTime()) {
				throw new BadRequestException('Listing end date must be after its start date.');
			}
			const existingListingList = await this.sectionGameListingRepository.findBySectionAndGameVersion(
				section.id!,
				gameVersion.id!,
				sectionGameListing.id,
			);
			if (existingListingList.some((listing) => listingWindowsOverlap(listing.startAt, listing.endAt, startAt, endAt))) {
				throw new ConflictException('Section game listing windows may not overlap for the same game version.');
			}

			const designatedPayor = data.designatedPayor ?? sectionGameListing.designatedPayor;
			const price = data.price === undefined ? sectionGameListing.price : data.price;
			const includedLicenseQuantity = data.includedLicenseQuantity === undefined ? sectionGameListing.includedLicenseQuantity : data.includedLicenseQuantity;
			const includedLicensePrice = data.includedLicensePrice === undefined ? sectionGameListing.includedLicensePrice : data.includedLicensePrice;
			const additionalLicensePrice = data.additionalLicensePrice === undefined ? sectionGameListing.additionalLicensePrice : data.additionalLicensePrice;
			validateSectionGameListingPricing({ designatedPayor, price, includedLicenseQuantity, includedLicensePrice, additionalLicensePrice });

			const course = sectionChanged || data.courseId !== undefined || section.courseList.getItems().length === 0
				? resolveSectionListingCourse(section, data.courseId)
				: section.courseList.getItems().find(({ id }) => id === sectionGameListing.course?.id) ?? sectionGameListing.course;
			const courseType = course?.courseType ?? sectionGameListing.courseType;
			const language = data.sectionId !== undefined ? section.language : sectionGameListing.language;

			const previousIncluded = sectionGameListing.includedLicensePrice;
			const previousAdditional = sectionGameListing.additionalLicensePrice;
			const cohortChanged = sectionChanged || versionChanged || startChanged
				|| course?.id !== sectionGameListing.course?.id || courseType !== sectionGameListing.courseType
				|| customization?.id !== sectionGameListing.customization?.id
				|| language !== sectionGameListing.language || designatedPayor !== sectionGameListing.designatedPayor
				|| endAt.getTime() !== sectionGameListing.endAt.getTime()
				|| listingPublicationDate?.getTime() !== sectionGameListing.publishedAt?.getTime()
				|| (licenseDurationDays ?? null) !== (sectionGameListing.licenseDurationDays ?? null)
				|| licenseEndAt?.getTime() !== sectionGameListing.licenseEndAt?.getTime()
				|| (includedLicenseQuantity ?? null) !== (sectionGameListing.includedLicenseQuantity ?? null)
				|| includedLicensePrice?.currency !== previousIncluded?.currency
				|| additionalLicensePrice?.currency !== previousAdditional?.currency;
			const archived = cohortChanged && await this.sectionGameListingRepository.preserveAcquisitionTerms(sectionGameListing);
			if (archived) {
				sectionGameListing.gradesFrozenAt = undefined;
				sectionGameListing.gradeFreezeCursor = undefined;
				sectionGameListing.institutionPriceHistory = undefined;
			} else if (!cohortChanged && previousIncluded && previousAdditional && includedLicensePrice && additionalLicensePrice
				&& (previousIncluded.minorUnitAmount !== includedLicensePrice.minorUnitAmount
					|| previousAdditional.minorUnitAmount !== additionalLicensePrice.minorUnitAmount)) {
				sectionGameListing.institutionPriceHistory = [...sectionGameListing.institutionPriceHistory ?? [], {
					effectiveUntil: new Date().toISOString(),
					includedMinorUnits: previousIncluded.minorUnitAmount,
					additionalMinorUnits: previousAdditional.minorUnitAmount,
				}];
			}

			sectionGameListing.course = course;
			sectionGameListing.courseType = courseType;
			sectionGameListing.section = section;
			sectionGameListing.gameVersion = gameVersion;
			sectionGameListing.language = language;
			sectionGameListing.customization = customization;
			sectionGameListing.designatedPayor = designatedPayor;
			sectionGameListing.price = price;
			sectionGameListing.startAt = startAt;
			sectionGameListing.endAt = endAt;
			sectionGameListing.licenseDurationDays = licenseDurationDays;
			sectionGameListing.licenseEndAt = licenseEndAt;
			sectionGameListing.includedLicenseQuantity = includedLicenseQuantity;
			sectionGameListing.includedLicensePrice = includedLicensePrice;
			sectionGameListing.additionalLicensePrice = additionalLicensePrice;
			if (Object.prototype.hasOwnProperty.call(data, 'publishedAt')) {
				sectionGameListing.publishedAt = data.publishedAt ?? undefined;
			}

			sectionGameListing.editRevision += 1;
			await this.sectionGameListingRepository.save(sectionGameListing);
			return sectionGameListing;
		});
	}

}