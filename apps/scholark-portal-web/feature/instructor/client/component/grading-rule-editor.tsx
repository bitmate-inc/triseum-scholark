"use client";

import { Button } from "@repo/ui/button";
import {
	Check,
	Plus,
	RefreshCw,
	Save,
	Trash2
} from "lucide-react";
import {
	useFormatter,
	useNow,
	useTranslations
} from "next-intl";
import {
	type FormEvent,
	useId,
	useState
} from "react";

import styles from "../../../../asset/style/instructor.module.css";
import { getApiErrorMessage } from "../../../auth/client/lib/api-error";
import {
	gradePointUnits,
	hasUncoveredScores,
	isCompletionCredit
} from "../../../education/shared/grading";
import { type InstructorRosterListing, useSaveInstructorGradingRuleMutation } from "../api/instructor-roster-api";

type RangeDraft<T extends string> = { id: string; minimum: string; maximum: string; value: T };
type PointRange<T extends string> = { minimum: number; maximum: number; value: T };
type Outcome = "pass" | "fail";

function toDrafts<T extends string>(ranges: PointRange<T>[] = []): RangeDraft<T>[] {
	return ranges.map(({ minimum, maximum, value }, index) => ({
		id: String(index), minimum: String(minimum), maximum: String(maximum), value,
	}));
}

function toRanges<T extends string>(drafts: RangeDraft<T>[]): PointRange<T>[] {
	return drafts.map(({ minimum, maximum, value }) => ({
		minimum: minimum.trim() === "" ? NaN : Number(minimum),
		maximum: maximum.trim() === "" ? NaN : Number(maximum),
		value,
	}));
}

function rangeError(ranges: PointRange<string>[], maximum: number) {
	if (ranges.some((range) => !Number.isFinite(range.minimum) || !Number.isFinite(range.maximum)
		|| range.minimum < 0 || range.maximum > maximum || range.minimum > range.maximum || !range.value.trim())) {
		return "gradingInvalidRange" as const;
	}
	const sorted = [...ranges].sort((a, b) => a.minimum - b.minimum);
	if (sorted.some((range, index) => index > 0 && sorted[index - 1]!.maximum >= range.minimum)) {
		return "gradingOverlappingRanges" as const;
	}
}

function RangeEditor<T extends string>({ title, rows, maximum, onChange, defaultValue, renderValue }: {
	title: string;
	rows: RangeDraft<T>[];
	maximum: number;
	onChange: (rows: RangeDraft<T>[]) => void;
	defaultValue: T;
	renderValue: (value: T, onChange: (value: T) => void) => React.ReactNode;
}) {
	const t = useTranslations("instructor");
	const format = useFormatter();
	const error = rangeError(toRanges(rows), maximum);

	function update(id: string, patch: Partial<RangeDraft<T>>) {
		onChange(rows.map((row) => row.id === id ? { ...row, ...patch } : row));
	}

	return <fieldset className={styles.rangeEditor}>
		<legend>{title}</legend>
		{rows.map((row, index) => <div className={styles.rangeRow} key={row.id} role="group" aria-label={t("gradingRangeNumber", { number: index + 1 })}>
			<label>{t("gradingFrom")}<input type="number" step="0.000001" value={row.minimum} onChange={(event) => update(row.id, { minimum: event.target.value })}/></label>
			<label>{t("gradingTo")}<input type="number" step="0.000001" value={row.maximum} onChange={(event) => update(row.id, { maximum: event.target.value })}/></label>
			{renderValue(row.value, (value) => update(row.id, { value }))}
			<button className={styles.gradingSecondary} type="button" aria-label={t("gradingRemoveRange", { number: index + 1 })} onClick={() => onChange(rows.filter(({ id }) => id !== row.id))}><Trash2 aria-hidden="true"/></button>
		</div>)}
		{error && <p className={styles.gradingError}>{t(error, { maximum: format.number(maximum, { maximumFractionDigits: 6 }) })}</p>}
		<button className={styles.gradingSecondary} type="button" disabled={rows.length >= 50} onClick={() => onChange([
			...rows, { id: crypto.randomUUID(), minimum: rows.length ? "" : "0", maximum: rows.length ? "" : String(maximum), value: defaultValue },
		])}><Plus aria-hidden="true"/>{t("gradingAddRange")}</button>
	</fieldset>;
}

export function GradingRuleEditor({ sectionId, listing, onSaved, onEdited, onSavingChange }: {
	sectionId: string;
	listing: InstructorRosterListing;
	onSaved: () => void;
	onEdited: () => void;
	onSavingChange: (saving: boolean) => void;
}) {
	const t = useTranslations("instructor");
	const library = useTranslations("library");
	const now = useNow({ updateInterval: 60_000 });
	const format = useFormatter();
	const levelsHeading = useId();
	const current = listing.gradingRule?.config;
	const structure = listing.progressStructure;
	const sectionList = structure?.sectionList ?? [];
	const [selection, setSelection] = useState(current?.sectionIndexList ?? []);
	const [levelPoints, setLevelPoints] = useState<Record<string, string>>(() => Object.fromEntries(
		Object.entries(current?.levelPoints ?? {}).map(([index, points]) => [index, String(points)]),
	));
	const [letters, setLetters] = useState(() => toDrafts(current?.letterGradeRanges));
	const [outcomes, setOutcomes] = useState(() => toDrafts(current?.passFailRanges));
	const [formatChoice, setFormatChoice] = useState<"" | "letter" | "pass_fail">(() => {
		const hasLetters = Boolean(current?.letterGradeRanges?.length);
		const hasOutcomes = Boolean(current?.passFailRanges?.length);
		return hasLetters === hasOutcomes ? "" : hasLetters ? "letter" : "pass_fail";
	});
	const [credit, setCredit] = useState(isCompletionCredit(current));
	const [confirmed, setConfirmed] = useState(false);
	const replacingLegacy = Boolean(current && current.method !== "completion_points");
	const [saved, setSaved] = useState(false);
	const [error, setError] = useState("");
	const [save, { isLoading }] = useSaveInstructorGradingRuleMutation();
	const selected = selection.filter((index) => sectionList.some((section) => section.sectionIndex === index));
	const points = Object.fromEntries(selected.map((index) => [index, credit ? 1 : Number(levelPoints[index] ?? 1)]));
	const maximum = Object.values(points).reduce((sum, value) => sum + gradePointUnits(value), 0) / 1_000_000;
	const letterRanges = toRanges(letters).map((range) => ({ ...range, value: range.value.trim() }));
	const outcomeRanges = credit ? [
		{ minimum: 0, maximum: maximum - 1, value: "fail" as const },
		{ minimum: maximum, maximum, value: "pass" as const },
	] : toRanges(outcomes);
	const ranges = credit || formatChoice === "pass_fail" ? outcomeRanges : letterRanges;
	const hasGaps = !credit && !rangeError(ranges, maximum) && hasUncoveredScores(Object.values(points), ranges);
	const exampleIndex = selected[0];
	const exampleScore = exampleIndex ? points[exampleIndex] ?? 0 : 0;
	const exampleGrade = ranges.find(({ minimum, maximum }) => minimum <= exampleScore && exampleScore <= maximum)?.value;
	const previousScore = exampleIndex ? current?.levelPoints?.[exampleIndex] : undefined;

	function clearFeedback() {
		setSaved(false);
		setError("");
	}

	function markEdited() {
		clearFeedback();
		onEdited();
	}

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!structure || isLoading || !selected.length) return;
		clearFeedback();
		if (replacingLegacy && !confirmed) return;
		if ((!credit && !formatChoice) || !ranges.length) {
			setError(t("gradingChooseOutcomeRange"));
			return;
		}
		const issue = rangeError(ranges, maximum);
		if (issue) {
			setError(t(issue, { maximum: format.number(maximum, { maximumFractionDigits: 6 }) }));
			return;
		}
		onSavingChange(true);
		try {
			await save({
				sectionId, listingId: listing.id, config: {
					schemaVersion: 1,
					progressSchemaVersion: structure.schemaVersion,
					method: "completion_points",
					sectionIndexList: selected,
					scoreMaximum: maximum,
					levelPoints: points,
					letterGradeRanges: !credit && formatChoice === "letter" ? letterRanges : undefined,
					passFailRanges: credit || formatChoice === "pass_fail" ? outcomeRanges : undefined,
				}
			}).unwrap();
			setSaved(true);
			onSaved();
		} catch (error) {
			const fallback = t("gradingRuleSaveFailed");
			setError(getApiErrorMessage(error, { generic: fallback, request: fallback }));
		} finally {
			onSavingChange(false);
		}
	}

	if (!sectionList.length) return <p className={styles.gradingUnavailable}>{t("gradingNoStructure")}</p>;

	return <form className={styles.gradingEditor} onSubmit={submit} aria-busy={isLoading}>
		<fieldset disabled={isLoading} className={styles.gradingFormFields}>
			<div className={styles.gradingFormatChoices}>
				{[true, false].map((value) => <label key={String(value)} data-selected={credit === value}>
					<input type="radio" name="grading-mode" checked={credit === value} onChange={() => { setCredit(value); markEdited(); }}/>
					{library(value ? "completionCredit" : "graded")}
				</label>)}
			</div>
			<p className={styles.gradingHelp}>{library(Date.parse(listing.endAt) <= now.getTime() ? "gradeClosed" : "gradeCutoff")} {format.dateTime(new Date(listing.endAt), { dateStyle: "medium", timeStyle: "short" })} · {t("affected", { count: listing.studentCount })}</p>
			{replacingLegacy && <p className={styles.gradingHelp}>{t("gradingLegacyRuleHelp")}</p>}
			<fieldset className={styles.gradingPanel} aria-labelledby={levelsHeading}>
				<div className={styles.gradingPanelHeader}>
					<div>
						<h3 id={levelsHeading}>{t("sectionsToGrade")}</h3>
						<p className={styles.gradingHelp}>{credit ? t("creditHelp") : t("gradingCompletedLevelsHelp")}</p>
					</div>
					<div className={styles.gradingTotal}>
						<span>{t("scoreMaximum")}</span><strong aria-live="polite">{format.number(maximum, { maximumFractionDigits: 6 })}</strong>
					</div>
				</div>
				<div className={styles.gradingLevels}>
					{sectionList.map(({ sectionIndex, label }) => {
						const checked = selected.includes(sectionIndex);
						const conflicting = !checked && selected.some((index) => index.startsWith(`${sectionIndex}.`) || sectionIndex.startsWith(`${index}.`));
						return <div key={sectionIndex} className={styles.gradingLevel} data-selected={checked}>
							<label><input type="checkbox" checked={checked} disabled={conflicting} onChange={(event) => {
								setSelection(event.target.checked ? [...selected, sectionIndex] : selected.filter((index) => index !== sectionIndex));
								markEdited();
							}}/><span>{label}</span></label>
							{checked && !credit && <label className={styles.gradingLevelPoints}>{t("levelPoints")}<input type="number" min="0.000001" step="0.000001" required value={levelPoints[sectionIndex] ?? "1"} onChange={(event) => {
								setLevelPoints({ ...levelPoints, [sectionIndex]: event.target.value });
								markEdited();
							}}/></label>}
						</div>;
					})}
				</div>
			</fieldset>
			{!credit && <fieldset className={styles.gradingMappings}>
				<legend>{t("gradingOutcomeFormat")}</legend>
				<div className={styles.gradingFormatChoices}>
					{(["letter", "pass_fail"] as const).map((choice) => <label key={choice} data-selected={formatChoice === choice}>
						<input type="radio" name="grade-format" value={choice} required checked={formatChoice === choice} onChange={() => {
							setFormatChoice(choice);
							markEdited();
						}}/>
						{t(choice === "letter" ? "gradingLetterFormat" : "gradingPassFailFormat")}
					</label>)}
				</div>
				{formatChoice && <p className={styles.gradingHelp}>{t("gradingScaleHelp")}</p>}
				{formatChoice === "letter" && <RangeEditor title={t("letterRanges")} rows={letters} maximum={maximum} onChange={(rows) => { setLetters(rows); markEdited(); }} defaultValue="" renderValue={(value, setValue) =>
					<label>{t("gradingLetter")}<input value={value} maxLength={12} onChange={(event) => setValue(event.target.value)}/></label>
				}/>}
				{formatChoice === "pass_fail" && <RangeEditor<Outcome> title={t("passFailRanges")} rows={outcomes} maximum={maximum} onChange={(rows) => { setOutcomes(rows); markEdited(); }} defaultValue="pass" renderValue={(value, setValue) =>
					<label>{t("gradingOutcome")}<select value={value} onChange={(event) => setValue(event.target.value === "fail" ? "fail" : "pass")}><option value="pass">{library("pass")}</option><option value="fail">{library("fail")}</option></select></label>
				}/>}
			</fieldset>}
			{hasGaps && <p className={styles.gradingError}>{t("uncovered")}</p>}
			{selected.length > 0 && <div className={styles.gradingExample}>
				{credit && <p>{t("creditScale", { total: maximum })}</p>}
				<p>{t("example", { level: sectionList.find(({ sectionIndex }) => sectionIndex === exampleIndex)?.label ?? "", points: format.number(exampleScore), total: format.number(maximum, { maximumFractionDigits: 6 }) })} {exampleGrade && (credit ? library(exampleGrade === "pass" ? "creditEarned" : "creditPending") : exampleGrade === "pass" || exampleGrade === "fail" ? library(exampleGrade) : exampleGrade)}</p>
				{previousScore != null && current && <p>{t("previousExample", { points: format.number(previousScore), total: format.number(current.scoreMaximum) })}</p>}
			</div>}
			{replacingLegacy && <label><input type="checkbox" checked={confirmed} onChange={(event) => { setConfirmed(event.target.checked); markEdited(); }}/> {t("replaceLegacy")}</label>}
			{listing.isGradingFinalized && <p className={styles.gradingHelp}>{t("recalculate")}</p>}
		</fieldset>
		<div className={styles.gradingEditorActions}>
			{saved && <span role="status"><Check aria-hidden="true"/>{t("gradingRuleSaved")}</span>}
			{error && <span role="alert">{error}</span>}
			<Button size="sm" disabled={isLoading || selected.length === 0 || (replacingLegacy && !confirmed) || Object.values(points).some((value) => !Number.isFinite(value) || value <= 0)} type="submit">
				{isLoading ? <RefreshCw className={styles.spin} aria-hidden="true"/> : <Save aria-hidden="true"/>}
				{t(isLoading ? "savingGradingRule" : "gradingSave")}
			</Button>
		</div>
	</form>;
}
