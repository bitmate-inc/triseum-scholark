import {
	Entity,
	ManyToOne,
	PrimaryKey,
	Property,
	Unique
} from '@mikro-orm/decorators/legacy';

import { Publisher } from '../../publisher/model/publisher.entity';

@Entity({ tableName: 'eula_revision' })
@Unique({ properties: ['publisher', 'version'] })
export class EulaRevision {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@ManyToOne(() => Publisher, { deleteRule: 'restrict' })
	publisher!: Publisher;

	@Property()
	title!: string;

	@Property()
	version!: string;

	@Property({ type: 'text' })
	documentUrl!: string;

	@Property({ type: 'datetime', nullable: true })
	publishedAt?: Date;

}
