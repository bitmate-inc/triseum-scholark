import { LockMode } from '@mikro-orm/core';
import {
	BadRequestException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { Currency } from '../../../shared/commerce/model/currency';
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

export interface CreateAdminSectionGameListingCommandData {
	sectionId: string;
	designatedPayor: SectionGameListingDesignatedPayor;
	endAt: Date;
	gameVersionId: string;
	includedLicenseQuantity?: number;
	licenseDurationDays?: number | null;
	licenseEndAt?: Date | null;
	price?: { currency: Currency; minorUnitAmount: number };
	includedLicensePrice?: { currency: Currency; minorUnitAmount: number };
	additionalLicensePrice?: { currency: Currency; minorUnitAmount: number };
	publishedAt?: Date;
	startAt: Date;
	courseId?: string;
	customizationId?: string;
}

@Injectable()
export class CreateAdminSectionGameListingCommand {

	constructor(
		private readonly sectionRepository: SectionRepository,
		private readonly gameVersionRepository: GameVersionRepository,
		private readonly gameCustomizationRepository: GameCustomizationRepository,
		private readonly sectionGameListingRepository: SectionGameListingRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
	) {}

	async execute(data: CreateAdminSectionGameListingCommandData): Promise<SectionGameListing> {
		return this.unitOfWork.transactional(async () => {
			const section = await this.sectionRepository.findOneBy({ id: data.sectionId }, { lockMode: LockMode.PESSIMISTIC_WRITE, relations: { courseList: true } });
			if (!section) {
				throw new NotFoundException('Section not found.');
			}

			const course = resolveSectionListingCourse(section, data.courseId);
			const gameVersion = await this.gameVersionRepository.findOneBy({ id: data.gameVersionId });
			if (!gameVersion) {
				throw new NotFoundException('Game version not found.');
			}
			if (!isGameVersionSupported(gameVersion) || !isGameVersionSupported(gameVersion, data.startAt)
				|| (data.publishedAt && !isGameVersionSupported(gameVersion, data.publishedAt))) {
				throw new BadRequestException('Game version support must cover the assignment start.');
			}
			if (data.publishedAt && !gameVersion.runUrl) {
				throw new BadRequestException('The game version needs a browser runtime before publishing this listing.');
			}
			const customization = data.customizationId
				? await this.gameCustomizationRepository.findOneBy({ id: data.customizationId })
				: undefined;
			if (data.customizationId && !customization) {
				throw new NotFoundException('Game customization not found.');
			}
			if (customization && customization.gameVersion.id !== gameVersion.id) {
				throw new BadRequestException('Customization must match the selected game version.');
			}
			if (customization && data.publishedAt && !customization.isPublished(data.publishedAt)) {
				throw new BadRequestException('Customization must be published before the listing.');
			}
			validateSectionGameListingPricing(data);
			validateSectionGameListingLicenseTerms(data);

			if (data.endAt.getTime() <= data.startAt.getTime()) {
				throw new BadRequestException('Listing end date must be after its start date.');
			}

			const existingListingList = await this.sectionGameListingRepository.findBySectionAndGameVersion(section.id!, gameVersion.id!);
			if (existingListingList.some((listing) => listingWindowsOverlap(listing.startAt, listing.endAt, data.startAt, data.endAt))) {
				throw new BadRequestException('Section game listing windows may not overlap for the same game version.');
			}

			const sectionGameListing = this.sectionGameListingRepository.create({
				section,
				course,
				courseType: course.courseType,
				customization,
				designatedPayor: data.designatedPayor,
				endAt: data.endAt,
				gameVersion,
				includedLicenseQuantity: data.includedLicenseQuantity,
				language: section.language,
				licenseDurationDays: data.licenseDurationDays,
				licenseEndAt: data.licenseEndAt,
				price: data.price,
				includedLicensePrice: data.includedLicensePrice,
				additionalLicensePrice: data.additionalLicensePrice,
				publishedAt: data.publishedAt,
				startAt: data.startAt,
			});
			await this.sectionGameListingRepository.save(sectionGameListing);
			return sectionGameListing;
		});
	}

}