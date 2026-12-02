import { Migration } from '@mikro-orm/migrations';

export class Migration20261128000300 extends Migration {

	override async up(): Promise<void> {
		this.addSql(`alter table "course" add column "course_type" varchar(255) not null default 'standard';`);
		this.addSql(`update "course" as course set "course_type" = 'game-based'
			where exists (
				select 1 from "section_course_list" as link
				join "section" as section on section.id = link.section_id
				where link.course_id = course.id and section.course_type = 'game-based'
			);`);
		this.addSql('alter table "section_game_listing" add column "course_id" uuid null references "course" ("id") on delete set null;');
		this.addSql(`update "section_game_listing" as listing set "course_id" = match.course_id
			from (
				select listing.id, (array_agg(course.id))[1] as course_id
				from "section_game_listing" as listing
				join "section_course_list" as link on link.section_id = listing.section_id
				join "course" as course on course.id = link.course_id and course.course_type = listing.course_type
				group by listing.id having count(*) = 1
			) as match where match.id = listing.id;`);
		this.addSql('alter table "section" drop column "course_type";');
	}

	override async down(): Promise<void> {
		this.addSql(`alter table "section" add column "course_type" varchar(255) not null default 'standard';`);
		this.addSql(`update "section" as section set "course_type" = 'game-based'
			where exists (
				select 1 from "section_course_list" as link
				join "course" as course on course.id = link.course_id
				where link.section_id = section.id and course.course_type = 'game-based'
			);`);
		this.addSql('alter table "section" alter column "course_type" drop default;');
		this.addSql('alter table "section_game_listing" drop column "course_id";');
		this.addSql('alter table "course" drop column "course_type";');
	}

}
