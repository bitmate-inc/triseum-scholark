import { DatabaseSeeder } from './database.seeder';
import {
	type CatalogSeedData,
	triseumCatalogSeedData,
	triseumCatalogUserSeedList,
	triseumSectionSeedData,
	triseumSectionUserSeedList,
} from './triseum.data';
import { UserSeeder } from './user.seeder';

class TriseumCatalogUserSeeder extends UserSeeder {

	protected override get userSeedList() {
		return triseumCatalogUserSeedList;
	}

}

class TriseumSectionUserSeeder extends UserSeeder {

	protected override get userSeedList() {
		return triseumSectionUserSeedList;
	}

}

export class TriseumCatalogSeeder extends DatabaseSeeder {

	protected override get catalogSeedData(): CatalogSeedData {
		return triseumCatalogSeedData;
	}

	protected override get userSeederClass(): typeof UserSeeder {
		return TriseumCatalogUserSeeder;
	}

	protected override get shouldLinkInstructorUser(): boolean {
		return false;
	}

}

export class TriseumSectionSeeder extends DatabaseSeeder {

	protected override get catalogSeedData(): CatalogSeedData {
		return triseumSectionSeedData;
	}

	protected override get userSeederClass(): typeof UserSeeder {
		return TriseumSectionUserSeeder;
	}

}