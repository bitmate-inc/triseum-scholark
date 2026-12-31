import {
	Entity,
	Index,
	ManyToOne,
	PrimaryKey,
	Property,
} from '@mikro-orm/decorators/legacy';

import { StaticFactory } from '../../../../../lib/factory/static.factory';
import type { CourseType } from '../../education/model/course.entity';
import { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { User } from '../../user/model/user.entity';
import { GameCustomization } from './game.customization.entity';
import { GameVersion } from './game.version.entity';

@Index({ name: 'game_license_listing_id_idx', properties: ['sectionGameListing', 'id'] })
@Index({ name: 'game_license_user_end_at_idx', properties: ['user', 'endAt'] })
@Entity({ tableName: 'game_license' })
export class GameLicense extends StaticFactory {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@ManyToOne(() => User, { deleteRule: 'cascade' })
	user!: User;

	@ManyToOne(() => SectionGameListing, { nullable: true, deleteRule: 'restrict' })
	sectionGameListing?: SectionGameListing;

	@ManyToOne(() => GameVersion, { deleteRule: 'restrict' })
	gameVersion!: GameVersion;

	@Property()
	language!: string;

	@Property({ type: 'string' })
	courseType!: CourseType;

	@ManyToOne(() => GameCustomization, { nullable: true, deleteRule: 'restrict' })
	customization?: GameCustomization;

	@Property()
	startAt!: Date;

	@Property()
	endAt!: Date;

	@Property({ onCreate: () => new Date() })
	createdAt?: Date;

	isExpired(referenceDate: Date = new Date()): boolean {
		return this.endAt <= referenceDate;
	}

	isActive(referenceDate: Date = new Date()): boolean {
		return this.startAt <= referenceDate && !this.isExpired(referenceDate);
	}

	static createForListing(
		terms: { licenseDurationDays?: number | null; licenseEndAt?: Date | null },
		data: Partial<GameLicense>,
		startAt = new Date(),
	): GameLicense {
		if (terms.licenseEndAt != null) {
			return GameLicense.create({ ...data, startAt, endAt: terms.licenseEndAt });
		}
		if (terms.licenseDurationDays == null) {
			throw new Error('Missing license duration.');
		}
		return GameLicense.createForDuration(terms.licenseDurationDays, data, startAt);
	}

	static createForDuration(durationDays: number, data: Partial<GameLicense> = {}, startAt = new Date()): GameLicense {
		const endAt = new Date(startAt);
		endAt.setUTCDate(endAt.getUTCDate() + durationDays);

		const license = GameLicense.create(data);
		license.startAt = startAt;
		license.endAt = endAt;

		return license;
	}

}
