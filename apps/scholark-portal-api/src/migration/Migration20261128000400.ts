import { Migration } from '@mikro-orm/migrations';

export class Migration20261128000400 extends Migration {

	override async up(): Promise<void> {
		this.addSql(`
			with missing as (
				select section.id, section.institution_id, section.name, section.status,
					gen_random_uuid() as course_id,
					case when exists (
						select 1 from section_game_listing as listing
						where listing.section_id = section.id and listing.course_type = 'game-based'
					) then 'game-based' else 'standard' end as course_type
				from section
				where not exists (
					select 1 from section_course_list as link where link.section_id = section.id
				)
			), new_course as (
				insert into course (id, institution_id, name, code, slug, status, course_type, created_at, updated_at)
				select course_id, institution_id, name, 'section-' || course_id, 'section-' || course_id,
					status, course_type, now(), now()
				from missing
				returning id
			)
			insert into section_course_list (section_id, course_id)
			select missing.id, new_course.id from missing join new_course on new_course.id = missing.course_id;
		`);
	}

	override async down(): Promise<void> {
		// Keep the backfilled courses and links, which may have been edited or reused.
	}

}
