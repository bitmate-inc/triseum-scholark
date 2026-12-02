import { Migration } from '@mikro-orm/migrations';

export class Migration20261128000200 extends Migration {

	override async up(): Promise<void> {
		this.addSql('alter table "game_version" add column "supported_until" date null;');
	}

	override async down(): Promise<void> {
		this.addSql('alter table "game_version" drop column "supported_until";');
	}

}
