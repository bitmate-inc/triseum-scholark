import {
	Entity,
	ManyToOne,
	PrimaryKey,
	Property,
	Unique
} from '@mikro-orm/decorators/legacy';

import { User } from '../../user/model/user.entity';
import { EulaRevision } from './eula.revision.entity';

@Entity({ tableName: 'eula_acceptance' })
@Unique({ properties: ['user', 'revision'] })
export class EulaAcceptance {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@ManyToOne(() => User, { deleteRule: 'cascade' })
	user!: User;

	@ManyToOne(() => EulaRevision, { deleteRule: 'restrict' })
	revision!: EulaRevision;

	@Property()
	acceptedAt!: Date;

}
