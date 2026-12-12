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
		if (Object.keys(data).length === 0) {
			throw new BadRequestException('At least one section game listing field must be provided.');
		}
		const fields = Object.keys(data).filter((key) => data[key as keyof UpdateAdminSectionGameListingCommandData] !== undefined);
		return this.unitOfWork.transactional(async () => {
			const sectionGameListing = await this.sectionGameListingRepository.findOneBy({ id }, {
				lockMode: LockMode.PESSIMISTIC_WRITE,
				relations: { section: true, course: true, gameVersion: true, customization: true },
			});
			if (!sectionGameListing) {
				throw new NotFoundException('Section game listing not found.');
			}
			if (sectionGameListing.isPublished() && data.price && fields.length === 1
				&& sectionGameListing.designatedPayor === SectionGameListingDesignatedPayor.STUDENT) {
				sectionGameListing.price = data.price;
				await this.sectionGameListingRepository.save(sectionGameListing);
				return sectionGameListing;
			}
			if (sectionGameListing.isPublished() && sectionGameListing.designatedPayor === SectionGameListingDesignatedPayor.INSTITUTION
				&& fields.length > 0 && fields.every((key) => key === 'includedLicensePrice' || key === 'additionalLicensePrice')) {
				const previousIncluded = sectionGameListing.includedLicensePrice;
				const previousAdditional = sectionGameListing.additionalLicensePrice;
				const includedLicensePrice = data.includedLicensePrice === undefined ? previousIncluded : data.includedLicensePrice;
				const additionalLicensePrice = data.additionalLicensePrice === undefined ? previousAdditional : data.additionalLicensePrice;
				validateSectionGameListingPricing({
					designatedPayor: sectionGameListing.designatedPayor,
					includedLicenseQuantity: sectionGameListing.includedLicenseQuantity,
					includedLicensePrice, additionalLicensePrice,
				});
				if (!previousIncluded || !previousAdditional
					|| includedLicensePrice!.currency !== previousIncluded.currency
					|| additionalLicensePrice!.currency !== previousAdditional.currency) {
					throw new ConflictException('Published institution pricing must keep the original currency.');
				}
				if (includedLicensePrice!.minorUnitAmount !== previousIncluded.minorUnitAmount
					|| additionalLicensePrice!.minorUnitAmount !== previousAdditional.minorUnitAmount) {
					sectionGameListing.institutionPriceHistory = [...sectionGameListing.institutionPriceHistory ?? [], {
						effectiveUntil: new Date().toISOString(),
						includedMinorUnits: previousIncluded.minorUnitAmount,
						additionalMinorUnits: previousAdditional.minorUnitAmount,
					}];
					sectionGameListing.includedLicensePrice = includedLicensePrice;
					sectionGameListing.additionalLicensePrice = additionalLicensePrice;
					await this.sectionGameListingRepository.save(sectionGameListing);
				}
				return sectionGameListing;
			}
			if (sectionGameListing.isPublished()) {
				throw new ConflictException('Published section game listings are immutable. Create a replacement instead.');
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
			if ((data.gameVersionId || data.startAt || data.publishedAt) && (!isGameVersionSupported(gameVersion) || !isGameVersionSupported(gameVersion, data.startAt ?? sectionGameListing.startAt)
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
			if (customization && listingPublicationDate && !customization.isPublished(listingPublicationDate)) {
				throw new BadRequestException('Customization must be published before the listing.');
			}

			const startAt = data.startAt ?? sectionGameListing.startAt;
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

			const sectionChanged = section.id !== sectionGameListing.section.id;
			if (sectionChanged || data.courseId !== undefined || section.courseList.getItems().length === 0) {
				const course = resolveSectionListingCourse(section, data.courseId);
				sectionGameListing.course = course;
				sectionGameListing.courseType = course.courseType;
			} else {
				const course = section.courseList.getItems().find(({ id }) => id === sectionGameListing.course?.id);
				if (course) {
					sectionGameListing.courseType = course.courseType;
				}
			}
			sectionGameListing.section = section;
			sectionGameListing.gameVersion = gameVersion;
			if (data.sectionId !== undefined) {
				sectionGameListing.language = section.language;
			}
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

			await this.sectionGameListingRepository.save(sectionGameListing);
			return sectionGameListing;
		});
	}

}