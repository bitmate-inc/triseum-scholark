import type { Opt } from '@mikro-orm/core';
import {
	Embedded,
	Entity,
	Index,
	ManyToOne,
	PrimaryKey,
	Property,
} from '@mikro-orm/decorators/legacy';

import { Money } from '../../../shared/commerce/model/money.entity';
import { GameCustomization } from '../../game/model/game.customization.entity';
import { GameVersion, wasGameVersionPublished } from '../../game/model/game.version.entity';
import { Course, type CourseType } from './course.entity';
import { Section } from './section.entity';

export enum SectionGameListingDesignatedPayor {
	STUDENT = 'student',
	INSTITUTION = 'institution',
}

@Index({ properties: ['gradesFrozenAt', 'endAt', 'id'] })
@Entity({ tableName: 'section_game_listing' })
export class SectionGameListing {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@Property({ type: 'uuid', nullable: true, hidden: true })
	revisionOf?: string;

	@Property({ type: 'integer', default: 0 })
	editRevision: number & Opt = 0;

	@ManyToOne(() => Section, { deleteRule: 'cascade' })
	section!: Section;

	@ManyToOne(() => Course, { nullable: true, deleteRule: 'set null' })
	course?: Course | null;

	@ManyToOne(() => GameVersion, { deleteRule: 'restrict' })
	gameVersion!: GameVersion;

	@Property()
	language!: string;

	@Property({ type: 'string' })
	courseType!: CourseType;

	@Property({ type: 'string' })
	designatedPayor!: SectionGameListingDesignatedPayor;

	@Embedded(() => Money, { nullable: true, prefix: 'price_' })
	price?: Money | null;

	@Embedded(() => Money, { nullable: true, prefix: 'included_license_price_' })
	includedLicensePrice?: Money | null;

	@Embedded(() => Money, { nullable: true, prefix: 'additional_license_price_' })
	additionalLicensePrice?: Money | null;

	@Property({ type: 'boolean', default: false, hidden: true })
	institutionPackageRecorded: boolean & Opt = false;

	@Property({ nullable: true, type: 'json', hidden: true })
	institutionPriceHistory?: {
		effectiveUntil: string;
		includedMinorUnits: number;
		additionalMinorUnits: number;
	}[];

	@Property({ nullable: true, type: 'integer' })
	includedLicenseQuantity?: number | null;

	@Property({ nullable: true, type: 'integer' })
	licenseDurationDays?: number | null;

	@Property({ nullable: true, type: 'datetime' })
	licenseEndAt?: Date | null;

	@ManyToOne(() => GameCustomization, { nullable: true, deleteRule: 'restrict' })
	customization?: GameCustomization;

	@Property()
	startAt!: Date;

	@Property()
	endAt!: Date;

	@Property({ type: 'datetime', nullable: true })
	gradesFrozenAt?: Date;

	@Property({ type: 'uuid', nullable: true })
	gradeFreezeCursor?: string;

	@Property({ nullable: true })
	publishedAt?: Date;

	@Property({ type: 'integer', default: 0 })
	gradeFreezeFailureCount: number & Opt = 0;

	@Property({ type: 'datetime', nullable: true })
	gradeFreezeRetryAt?: Date;

	resetGradeFreeze(): void {
		this.gradesFrozenAt = undefined;
		this.gradeFreezeCursor = undefined;
		this.gradeFreezeFailureCount = 0;
		this.gradeFreezeRetryAt = undefined;
	}

	isPublished(referenceDate: Date = new Date()): boolean {
		return this.publishedAt != null && this.publishedAt <= referenceDate;
	}

	isExpired(referenceDate: Date = new Date()): boolean {
		return this.endAt <= referenceDate;
	}

	isActive(referenceDate: Date = new Date()): boolean {
		return this.startAt <= referenceDate && !this.isExpired(referenceDate);
	}

	isAvailable(referenceDate: Date = new Date()): boolean {
		return this.isPublished(referenceDate) && this.isActive(referenceDate);
	}

	canBeAcquired(referenceDate: Date = new Date(), historical = false): boolean {
		return this.isAvailable(referenceDate)
			&& (this.licenseEndAt == null || referenceDate < this.licenseEndAt)
			&& (historical ? wasGameVersionPublished(this.gameVersion, referenceDate) : this.gameVersion.isPublished(referenceDate))
			&& this.gameVersion.game.isPublished(referenceDate);
	}

	@Property({ onCreate: () => new Date() })
	createdAt?: Date;

	@Property({ onCreate: () => new Date(), onUpdate: () => new Date() })
	updatedAt?: Date;

}
