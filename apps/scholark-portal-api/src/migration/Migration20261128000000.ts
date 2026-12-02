import { Migration } from '@mikro-orm/migrations';

export class Migration20261128000000 extends Migration {

	override async up(): Promise<void> {
		this.addSql(`alter table "section_game_listing"
			add column "included_license_price_minor_unit_amount" int,
			add column "included_license_price_currency" text check ("included_license_price_currency" in ('USD')),
			add column "additional_license_price_minor_unit_amount" int,
			add column "additional_license_price_currency" text check ("additional_license_price_currency" in ('USD'));`);
	}

	override async down(): Promise<void> {
		this.addSql(`alter table "section_game_listing"
			drop column "included_license_price_minor_unit_amount",
			drop column "included_license_price_currency",
			drop column "additional_license_price_minor_unit_amount",
			drop column "additional_license_price_currency";`);
	}

}
