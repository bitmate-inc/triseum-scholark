import {
	Entity,
	ManyToOne,
	PrimaryKey,
	Property,
} from '@mikro-orm/decorators/legacy';

import { SectionGameListing } from './section.game.listing.entity';

@Entity({ tableName: 'acquisition_code' })
export class AcquisitionCode {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@Property({ unique: true })
	codeDigest!: string;

	@Property({ nullable: true, type: 'text', hidden: true })
	encryptedCode?: string;

	@Property({ length: 4 })
	codeSuffix!: string;

	@ManyToOne(() => SectionGameListing, { nullable: true, deleteRule: 'restrict' })
	sectionGameListing?: SectionGameListing;

	@Property()
	expiresAt!: Date;

	@Property({ nullable: true })
	revokedAt?: Date;

	@Property({ onCreate: () => new Date() })
	createdAt?: Date;

}
