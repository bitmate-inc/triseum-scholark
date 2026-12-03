import type { Media } from "../../../media/shared/model/media";

export type TaxonomyType = "category" | "genre" | "skill" | "subject" | "theme";

export type TaxonomyTerm = {
	id: string;
	type: TaxonomyType;
	label: string;
	slug: string;
};

export type GameTaxonomyTerm = {
	taxonomyTerm: TaxonomyTerm;
	isPrimary: boolean;
	sortOrder: number;
};

export type Publisher = {
	id: string;
	name: string;
	slug: string;
	websiteUrl?: string;
};

export type Game = {
	id: string;
	slug: string;
	title: string;
	summary?: string;
	description?: string;
	cover?: Media;
	publisher: Publisher;
	taxonomyList: GameTaxonomyTerm[];
	estimatedLengthMinutesMin?: number;
	estimatedLengthMinutesMax?: number;
	featured?: boolean;
	mediaList?: Media[];
	publishedAt?: string;
};

export function getGameTagList(game: Game): string[] {
	return [...game.taxonomyList]
		.sort((left, right) => left.sortOrder - right.sortOrder)
		.map(({ taxonomyTerm }) => taxonomyTerm.label);
}

export function formatEstimatedLength(game: Game, locale: string): string | undefined {
	const { estimatedLengthMinutesMin: min, estimatedLengthMinutesMax: max } = game;
	if (min === undefined || max === undefined) return undefined;

	const useHours = min % 60 === 0 && max % 60 === 0;
	const unit = useHours ? "hour" : "minute";
	const formatter = new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "long" });
	const minValue = useHours ? min / 60 : min;
	const maxValue = useHours ? max / 60 : max;

	return `${formatter.format(minValue)}–${formatter.format(maxValue)}`;
}

export function formatListingPrice(price: { currency: string; minorUnitAmount: number }, locale: string): string {
	return new Intl.NumberFormat(locale, {
		currency: price.currency,
		style: "currency",
	}).format(price.minorUnitAmount / 100);
}

export function formatListingLanguage(language: string, locale: string): string {
	const languageTag = language.replaceAll("_", "-");
	try {
		return new Intl.DisplayNames([locale], { type: "language" }).of(languageTag) ?? language.toUpperCase();
	} catch {
		return language.toUpperCase();
	}
}

export function formatCourseType(courseType: string): string {
	return courseType
		.split("-")
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");
}
