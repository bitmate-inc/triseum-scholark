import {
	Entity,
	PrimaryKey,
	Property
} from '@mikro-orm/decorators/legacy';

@Entity({ tableName: 'legacy_import_mapping' })
export class LegacyImportMapping {

	@PrimaryKey()
	sourceKey!: string;

	@Property()
	targetType!: string;

	@Property({ type: 'uuid' })
	targetId!: string;

	@Property()
	sourceHash!: string;

	@Property({ type: 'json' })
	lastImported!: Record<string, unknown>;

	@Property({ type: 'json', nullable: true })
	sourceMetadata?: Record<string, unknown>;

}
