import {
	Embedded,
	Entity,
	Enum,
	ManyToOne,
	PrimaryKey,
	Property,
} from '@mikro-orm/decorators/legacy';

import { StaticFactory } from '../../../../../lib/factory/static.factory';
import { Money } from '../../../shared/commerce/model/money.entity';
import type { CourseType } from '../../education/model/course.entity';
import { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { GameCustomization } from '../../game/model/game.customization.entity';
import { PublicGameListing } from '../../game/model/public.game.listing.entity';
import { PublicGameListingPriceGroup } from '../../game/model/public.game.listing.price.group.entity';
import { User } from '../../user/model/user.entity';

export enum GamePaymentAttemptStatus {
	PENDING = 'pending',
	FULFILLED = 'fulfilled',
	FAILED = 'failed',
	RECONCILIATION_REQUIRED = 'reconciliation_required',
}

@Entity({ tableName: 'game_payment_attempt' })
export class GamePaymentAttempt extends StaticFactory {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@ManyToOne(() => User, { deleteRule: 'restrict' })
	user!: User;

	@ManyToOne(() => PublicGameListing, { deleteRule: 'restrict', nullable: true })
	publicListing?: PublicGameListing;

	@ManyToOne(() => PublicGameListingPriceGroup, { deleteRule: 'restrict', nullable: true })
	publicListingPriceGroup?: PublicGameListingPriceGroup;

	@Property({ nullable: true })
	publicListingEndAtSnapshot?: Date | null;

	@Property({ default: false })
	publicListingEndAtSnapshotted = false;

	@ManyToOne(() => SectionGameListing, { deleteRule: 'restrict', nullable: true })
	sectionGameListing?: SectionGameListing;

	@Property({ nullable: true, unique: true })
	stripeCheckoutSessionId?: string;

	@Property({ nullable: true })
	stripePaymentIntentId?: string;

	@Enum(() => GamePaymentAttemptStatus)
	status: GamePaymentAttemptStatus = GamePaymentAttemptStatus.PENDING;

	@Property({ nullable: true })
	fulfillmentFailureMessage?: string | null;

	@Embedded(() => Money, { prefix: 'price_' })
	price!: Money;

	@Property()
	language!: string;

	@Property({ type: 'string' })
	courseType!: CourseType;

	@Property({ nullable: true, type: 'integer' })
	licenseDurationDays?: number | null;

	@Property({ nullable: true, type: 'datetime' })
	licenseEndAt?: Date | null;

	@ManyToOne(() => GameCustomization, { deleteRule: 'restrict', nullable: true })
	customization?: GameCustomization;

	@Property({ onCreate: () => new Date() })
	createdAt?: Date;

	@Property({ nullable: true })
	fulfilledAt?: Date;

}
