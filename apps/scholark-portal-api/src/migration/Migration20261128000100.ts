import { Migration } from '@mikro-orm/migrations';

export class Migration20261128000100 extends Migration {

	override async up(): Promise<void> {
		for (const table of ['section_game_listing', 'game_payment_attempt']) {
			this.addSql(`alter table "${table}"
				alter column "license_duration_days" drop not null,
				add column "license_end_at" timestamptz null;`);
		}
	}

	override async down(): Promise<void> {
		for (const table of ['section_game_listing', 'game_payment_attempt']) {
			this.addSql(`alter table "${table}"
				alter column "license_duration_days" set not null,
				drop column "license_end_at";`);
		}
	}

}
