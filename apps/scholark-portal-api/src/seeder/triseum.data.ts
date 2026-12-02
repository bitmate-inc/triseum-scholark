
import { EducationCatalogStatus } from '../app/core/feature/education/model/education.catalog.status';
import { SectionGameGradingMethod } from '../app/core/feature/education/model/section.game.grading.rule.entity';
import { SectionGameListingDesignatedPayor } from '../app/core/feature/education/model/section.game.listing.entity';
import { GameAcquisitionMechanism } from '../app/core/feature/game/model/game.acquisition.entity';
import { TaxonomyType } from '../app/core/feature/taxonomy/model/taxonomy.term.entity';
import type {
	AcquisitionCodeSeed,
	CourseSeed,
	GameCustomizationSeed,
	GameProgressSnapshotSeed,
	GameSeed,
	GameVersionSeed,
	InstitutionSeed,
	InstructorSeed,
	PublicListingSeed,
	PublisherMemberSeed,
	PublisherSeed,
	SectionGameGradingRuleSeed,
	SectionGameListingSeed,
	SectionSeed,
	UserGameLicenseSeed,
} from './catalog.data';
import {
	gameSeedList,
	gameVersionSeedList,
	instructorSeedList,
	publicListingSeedList,
	publisherMemberSeedList,
	publisherSeedList,
} from './catalog.data';
import { userSeedList } from './user.data';

export interface CatalogSeedData {
	acquisitionCodeSeedList: AcquisitionCodeSeed[];
	sectionGameGradingRuleSeedList: SectionGameGradingRuleSeed[];
	sectionGameListingSeedList: SectionGameListingSeed[];
	sectionSeedList: SectionSeed[];
	courseSeedList: CourseSeed[];
	gameCustomizationSeedList: GameCustomizationSeed[];
	gameProgressSnapshotSeedList: GameProgressSnapshotSeed[];
	gameSeedList: GameSeed[];
	gameVersionSeedList: GameVersionSeed[];
	institutionSeedList: InstitutionSeed[];
	instructorSeedList: InstructorSeed[];
	publicListingSeedList: PublicListingSeed[];
	publisherMemberSeedList: PublisherMemberSeed[];
	publisherSeedList: PublisherSeed[];
	userGameLicenseSeedList: UserGameLicenseSeed[];
}

const arteMecenasGameSeed = gameSeedList.find(({ slug }) => slug === 'arte-mecenas')!;

const triseumAdditionalGameSeedList: GameSeed[] = [
	{
		id: '00000000-0000-4000-8000-000000000008',
		slug: 'arte-lumiere',
		title: 'ARTé: Lumière',
		summary: 'Explore 19th-century Paris and the birth of Impressionism through art and society.',
		description: 'As an art collector in Paris, discover the connections between art and society during a rapidly changing era. Explore the transition from traditional Salons to exhibitions and the artists who transformed modern art.',
		cover: {
			type: 'image',
			src: 'https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=1800&q=85',
			alt: 'ARTé: Lumière key art',
		},
		publisherSlugList: ['triseum'],
		taxonomyList: arteMecenasGameSeed.taxonomyList,
		estimatedLengthMinutesMin: 120,
		estimatedLengthMinutesMax: 180,
		isFeatured: false,
		publishedAt: new Date('2026-01-08T00:00:00.000Z'),
		mediaList: [],
	},
	{
		id: '00000000-0000-4000-8000-000000000009',
		slug: 'arte-hemut',
		title: 'ARTé: Hemut',
		summary: 'An ARTé game from Triseum for art history and appreciation courses.',
		description: 'An interactive game-based learning experience from Triseum’s ARTé collection.',
		cover: {
			type: 'image',
			src: 'https://images.unsplash.com/photo-1561214115-f2f134cc4912?auto=format&fit=crop&w=1800&q=85',
			alt: 'ARTé: Hemut key art',
		},
		publisherSlugList: ['triseum'],
		taxonomyList: arteMecenasGameSeed.taxonomyList,
		estimatedLengthMinutesMin: 120,
		estimatedLengthMinutesMax: 180,
		isFeatured: false,
		publishedAt: new Date('2026-01-09T00:00:00.000Z'),
		mediaList: [],
	},
];

const triseumGameSeedList: GameSeed[] = [arteMecenasGameSeed, ...triseumAdditionalGameSeedList];

const triseumGameVersionSeedList: GameVersionSeed[] = [
	...gameVersionSeedList.filter(({ gameSlug }) => gameSlug === 'arte-mecenas'),
	{
		id: '00000000-0000-4000-8000-000000000315',
		gameSlug: 'arte-lumiere',
		description: 'The initial published build of ARTé: Lumière.',
		publisherVersion: '1.0.0',
		publishedAt: new Date('2026-01-08T00:00:00.000Z'),
		runUrl: 'https://play.triseum.com/arte-lumiere',
	},
	{
		id: '00000000-0000-4000-8000-000000000316',
		gameSlug: 'arte-hemut',
		description: 'The initial published build of ARTé: Hemut.',
		publisherVersion: '1.0.0',
		publishedAt: new Date('2026-01-09T00:00:00.000Z'),
		runUrl: 'https://play.triseum.com/arte-hemut',
	},
];

export const triseumCatalogUserSeedList = userSeedList.filter(
	({ email }) => ['user1@scholark.com', 'user2@scholark.com'].includes(email),
);

export const triseumSectionUserSeedList = userSeedList.filter(
	({ email }) => ['user1@scholark.com', 'user2@scholark.com'].includes(email),
);

const emptyCatalogSeedData: CatalogSeedData = {
	acquisitionCodeSeedList: [],
	sectionGameGradingRuleSeedList: [],
	sectionGameListingSeedList: [],
	sectionSeedList: [],
	courseSeedList: [],
	gameCustomizationSeedList: [],
	gameProgressSnapshotSeedList: [],
	gameSeedList: [],
	gameVersionSeedList: [],
	institutionSeedList: [],
	instructorSeedList: [],
	publicListingSeedList: [],
	publisherMemberSeedList: [],
	publisherSeedList: [],
	userGameLicenseSeedList: [],
};

export const triseumCatalogSeedData: CatalogSeedData = {
	...emptyCatalogSeedData,
	gameSeedList: triseumGameSeedList,
	gameVersionSeedList: triseumGameVersionSeedList,
	publisherMemberSeedList: publisherMemberSeedList.filter(({ publisherSlug }) => publisherSlug === 'triseum'),
	publisherSeedList: publisherSeedList.filter(({ slug }) => slug === 'triseum'),
};

const triseumDemoInstitutionSlug = 'triseum-demo-institution';
const triseumDemoCourseSlug = 'triseum-demo-course';
const triseumDemoSectionSlug = 'triseum-demo-section';
const triseumDemoSectionGameListingId = '00000000-0000-4000-8000-000000000904';
const triseumDemoGameVersionSeedId = '00000000-0000-4000-8000-000000000314';
const triseumDemoPublicListingSeed = publicListingSeedList.find(
	({ gameVersionSeedId }) => gameVersionSeedId === triseumDemoGameVersionSeedId,
)!;

export const triseumSectionSeedData: CatalogSeedData = {
	...triseumCatalogSeedData,
	sectionGameGradingRuleSeedList: [
		{
			sectionGameListingSeedId: triseumDemoSectionGameListingId,
			config: {
				method: SectionGameGradingMethod.POINTS,
				progressSchemaVersion: 1,
				schemaVersion: 1,
				scoreMaximum: 100,
				sectionIndexList: ['0', '1', '2', '3'],
			},
			createdByEmail: 'user2@scholark.com',
			id: '00000000-0000-4000-8000-000000000907',
			revision: 1,
		},
	],
	sectionGameListingSeedList: [
		{
			id: triseumDemoSectionGameListingId,
			sectionSlug: triseumDemoSectionSlug,
			gameSlug: 'arte-mecenas',
			gameVersionSeedId: triseumDemoGameVersionSeedId,
			designatedPayor: SectionGameListingDesignatedPayor.STUDENT,
		},
	],
	sectionSeedList: [
		{
			id: '00000000-0000-4000-8000-000000000903',
			institutionSlug: triseumDemoInstitutionSlug,
			name: 'ARTé Section Demo',
			code: 'ARTE-DEMO-01',
			language: 'en',
			slug: triseumDemoSectionSlug,
			status: EducationCatalogStatus.ACTIVE,
			courseSlugList: [triseumDemoCourseSlug],
			instructorSlugList: ['user2-instructor'],
			taxonomyTermKeyList: [
				`${TaxonomyType.Subject}:art-history`,
				`${TaxonomyType.Category}:humanities`,
			],
		},
	],
	gameProgressSnapshotSeedList: [
		{
			content: {
				sectionList: [
					{ sectionIndex: '0', metrics: { points: 24, turns: 21 }, completionPercent: 100, completed: true },
					{ sectionIndex: '1', metrics: { points: 18, turns: 17 }, completionPercent: 75, completed: false },
					{ sectionIndex: '2', metrics: { points: 12, turns: 14 }, completionPercent: 50, completed: false },
					{ sectionIndex: '3', metrics: { points: 5, turns: 10 }, completionPercent: 20, completed: false },
				],
				summary: {
					completed: false,
					completionPercent: 62,
					metrics: { points: 59, turns: 62 },
					playTimeSeconds: 4_680,
					sessionCount: 6,
				},
			},
			gameLicenseSeedId: '00000000-0000-4000-8000-000000000905',
			id: '00000000-0000-4000-8000-000000000906',
			schemaVersion: 1,
		},
	],
	courseSeedList: [
		{
			id: '00000000-0000-4000-8000-000000000902',
			institutionSlug: triseumDemoInstitutionSlug,
			name: 'Art History Through Games',
			code: 'ARTE-101',
			slug: triseumDemoCourseSlug,
			courseType: 'game-based',
			status: EducationCatalogStatus.ACTIVE,
		},
	],
	institutionSeedList: [
		{
			id: '00000000-0000-4000-8000-000000000901',
			name: 'Triseum Demo University',
			slug: triseumDemoInstitutionSlug,
			instructorSlugList: ['user2-instructor'],
			status: EducationCatalogStatus.ACTIVE,
		},
	],
	instructorSeedList: instructorSeedList.filter(({ slug }) => slug === 'user2-instructor'),
	publicListingSeedList: [triseumDemoPublicListingSeed],
	userGameLicenseSeedList: [
		{
			id: '00000000-0000-4000-8000-000000000908',
			email: 'user1@scholark.com',
			language: 'en',
			publicListingSeedId: triseumDemoPublicListingSeed.id,
			sectionGameListingSeedId: triseumDemoSectionGameListingId,
			acquisitionMechanism: GameAcquisitionMechanism.USER_PAID,
			acquiredAt: new Date('2026-10-22T00:00:00.000Z'),
			startAt: new Date('2026-10-22T00:00:00.000Z'),
			endAt: new Date('2026-11-01T23:59:59.999Z'),
		},
		{
			id: '00000000-0000-4000-8000-000000000909',
			email: 'user1@scholark.com',
			language: 'en',
			publicListingSeedId: triseumDemoPublicListingSeed.id,
			sectionGameListingSeedId: triseumDemoSectionGameListingId,
			acquisitionMechanism: GameAcquisitionMechanism.USER_PAID,
			acquiredAt: new Date('2026-11-02T00:00:00.000Z'),
			startAt: new Date('2026-11-02T00:00:00.000Z'),
			endAt: new Date('2026-11-12T23:59:59.999Z'),
		},
		{
			id: '00000000-0000-4000-8000-000000000905',
			email: 'user1@scholark.com',
			language: 'en',
			publicListingSeedId: triseumDemoPublicListingSeed.id,
			sectionGameListingSeedId: triseumDemoSectionGameListingId,
			acquisitionMechanism: GameAcquisitionMechanism.USER_PAID,
			acquiredAt: new Date('2026-11-13T00:00:00.000Z'),
			startAt: new Date('2026-11-13T00:00:00.000Z'),
			endAt: new Date('2026-12-13T23:59:59.999Z'),
		},
	],
};