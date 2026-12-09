import {
	Entity,
	Index,
	ManyToOne,
	PrimaryKey,
	Property
} from '@mikro-orm/decorators/legacy';

import { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { GameLicense } from './game.license.entity';

@Entity({ tableName: 'game_license_power_score' })
@Index({ properties: ['sectionGameListing', 'schemaVersion', 'sectionIndex', 'powerScore'] })
export class GameLicensePowerScore {

	@ManyToOne(() => GameLicense, { primary: true, deleteRule: 'cascade' })
	gameLicense!: GameLicense;

	@PrimaryKey()
	sectionIndex!: string;

	@ManyToOne(() => SectionGameListing, { deleteRule: 'cascade' })
	sectionGameListing!: SectionGameListing;

	@Property()
	schemaVersion!: number;

	@Property({ type: 'double' })
	powerScore!: number;

}
