"use client";

import {
	AlertCircle,
	ArrowLeft,
	Check,
	RefreshCw,
	Save
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
	type FormEvent,
	useEffect,
	useState
} from "react";

import styles from "../../../../asset/style/instructor.module.css";
import { Link } from "../../../../i18n/navigation";
import {
	type CreateInstructorSectionGameGradingRuleRequestDto,
	type InstructorSectionGameListingResponseDto,
	useInstructorCreateSectionGameGradingRuleMutation,
} from "../../../api/client/api/generated-api";
import { GameVersionSupportBadge } from "../../../catalog/client/component/game-version-support-badge";
import { useDebouncedValue } from "../../../catalog/client/hook/use-debounced-value";
import { useGetInstructorPowerScoreLeaderboardQuery, useGetInstructorRosterQuery } from "../api/instructor-roster-api";
import { LmsExportSelect } from "./lms-export-select";
import { SectionInvite } from "./section-invite";
import { StudentDetailsDialog } from "./student-details-dialog";

export function InstructorSectionView({ sectionId, gameListingId, groupedView }: { sectionId: string; gameListingId: string; groupedView: boolean }) {
	const locale = useLocale();
	const t = useTranslations("instructor");
	const [studentQuery, setStudentQuery] = useState("");
	const [progressFilter, setProgressFilter] = useState("all");
	const search = useDebouncedValue(studentQuery.trim(), 300);
	const [page, setPage] = useState({ offset: 0, search: "" });
	const offset = page.search === search ? page.offset : 0;
	const { data, error, isLoading, isFetching, refetch } = useGetInstructorRosterQuery({
		sectionId, listingId: gameListingId, offset, search, progress: progressFilter,
	});

	const gradesPending = data?.sectionGameListingList.some((listing) => listing.isGradeCalculationPending);
	useEffect(() => {
		if (!gradesPending) {
			return;
		}
		const timer = setInterval(() => { void refetch(); }, 3000);
		return () => clearInterval(timer);
	}, [gradesPending, refetch]);

	if (isLoading) {
		return <main className={styles.page}><div className={styles.state}><RefreshCw className={styles.spin} aria-hidden="true"/><p>{t("loadingSection")}</p></div></main>;
	}

	if (error || !data) {
		return (
			<main className={styles.page}>
				<div className={styles.state} role="alert">
					<AlertCircle aria-hidden="true"/>
					<h1>{t("sectionUnavailable")}</h1>
					<p>{t("sectionLoadFailed")}</p>
					<button className={styles.retryButton} onClick={() => refetch()} type="button">{t("tryAgain")}</button>
				</div>
			</main>
		);
	}

	const { section, sectionGameListingList } = data;
	const listingList = sectionGameListingList;
	const selectedGameList = listingList.filter((listing) => listing.id === gameListingId);

	return (
		<main className={styles.page}>
			<Link className={styles.backLink} href={groupedView ? "/instructor?view=course" : "/instructor"}><ArrowLeft aria-hidden="true"/>{t("backToGames")}</Link>
			<header className={styles.pageHeader}>
				<div>
					<p className={styles.kicker}>{section.name}</p>
					<h1>{selectedGameList[0]?.gameTitle ?? t("gameUnavailable")}</h1>
					{selectedGameList[0] ? <p className={styles.description}>{t("publisherVersion", { version: selectedGameList[0].publisherVersion })}<GameVersionSupportBadge supportedUntil={selectedGameList[0].supportedUntil}/></p> : null}
				</div>
				{selectedGameList.length > 0 && <LmsExportSelect key={gameListingId}/>}
			</header>

			{selectedGameList[0]?.canCreateInvite && <SectionInvite key={gameListingId} sectionId={sectionId} listingId={gameListingId}/>}

			{selectedGameList.some((listing) => listing.totalStudentCount > 0) || studentQuery || progressFilter !== "all" ? (
				<div className={styles.rosterFilters}>
					<label>{t("searchStudents")}
						<input maxLength={200} onChange={(event) => setStudentQuery(event.target.value)} placeholder={t("searchStudentsPlaceholder")} type="search" value={studentQuery}/>
					</label>
					<label>{t("filterProgress")}
						<select onChange={(event) => { setProgressFilter(event.target.value); setPage({ offset: 0, search }); }} value={progressFilter}>
							<option value="all">{t("allProgress")}</option>
							<option value="unreported">{t("progressUnavailable")}</option>
							<option value="incomplete">{t("progressBelowFull")}</option>
							<option value="complete">{t("progressFull")}</option>
						</select>
					</label>
				</div>
			) : null}

			{selectedGameList.length ? selectedGameList.map((listing) => {
				const studentList = listing.studentList;
				return (
					<section className={styles.gameSection} key={listing.id}>
						<header className={styles.gameHeader}>
							<h2>{t("students")}</h2>
							<p className={styles.count}>{search || progressFilter !== "all" ? t("filteredStudentCount", { shown: studentList.length, total: listing.totalStudentCount }) : t("studentCount", { count: listing.totalStudentCount })}</p>
						</header>
						<details className={styles.gradingDisclosure}>
							<summary><strong>{t("gradingRule")}</strong><span>{listing.isGradingFinalized ? t("gradingFinalized") : listing.isGradeCalculationPending ? t("gradingCalculating") : listing.gradingRule ? t("gradingScheduled") : t("gradingRuleMissing")}</span></summary>
							<GradingRuleEditor sectionId={section.id} listing={listing} onSaved={() => refetch()}/>
						</details>

						<PowerScoreLeaderboard key={listing.id} listing={listing} sectionId={sectionId}/>

						{studentList.length ? (
							<div className={styles.tableWrap}>
								<table className={`${styles.table} ${styles.studentTable}`}>
									<thead>
										<tr>
											<th scope="col">{t("student")}</th>
											<th scope="col">{t("progress")}</th>
											<th scope="col">{t("grade")}</th>
											<th scope="col">{t("details")}</th>
										</tr>
									</thead>
									<tbody>
										{studentList.map((student) => {
											const fullName = [student.firstName, student.lastName].filter(Boolean).join(" ");
											const studentName = fullName || t("student");
											const progress = student.progress?.summary?.completionPercent;
											const gradeResult = student.gradeResult?.content;
											return (
												<tr key={`${student.id}-${student.startAt}`}>
													<th scope="row">
														<span className={styles.studentName}>{studentName}</span>
														<span className={styles.studentEmail}>{student.email}</span>
													</th>
													<td data-label={t("progress")}>
														{progress !== undefined && progress !== null ? (
															<div className={styles.progressCell}>
																<div className={styles.progressCaption}>
																	<span>{formatNumber(progress, locale)}%</span>
																</div>
																<div
																	className={styles.progressTrack}
																	role="progressbar"
																	aria-label={t("studentProgress", { studentName })}
																	aria-valuemin={0}
																	aria-valuemax={100}
																	aria-valuenow={Math.max(0, Math.min(100, progress))}
																	aria-valuetext={t("progressPercentage", { percentage: formatNumber(progress, locale) })}
																>
																	<span className={styles.progressFill} style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}/>
																</div>
															</div>
														) : <span className={styles.progressUnavailable}>{t("progressUnavailable")}</span>}
													</td>
													<td data-label={t("grade")}>
														{gradeResult ? (
															<div className={styles.gradeCell}>
																<strong>{gradeResult.scoreGiven == null
																	? t("gradeUnavailable")
																	: `${formatNumber(gradeResult.scoreGiven, locale)} / ${formatNumber(gradeResult.scoreMaximum, locale)}`}</strong>
																<span>{t(`gradingStatus.${gradeResult.gradingProgress}`)}</span>
															</div>
														) : <span className={styles.progressUnavailable}>{listing.gradingRule ? t("gradePending") : t("gradingRuleMissing")}</span>}
													</td>
													<td data-label={t("details")}><StudentDetailsDialog sectionId={section.id} listing={listing} student={student} studentName={studentName}/></td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
						) : (
							<p className={styles.emptyInline}>{search || progressFilter !== "all" ? t("noMatchingStudents") : t("noStudents")}</p>
						)}
						{listing.totalStudentCount > 50 || offset > 0 ? (
							<div className={styles.rosterFilters}>
								<button type="button" disabled={isFetching || search !== studentQuery.trim() || offset === 0} onClick={() => setPage({ offset: Math.max(0, offset - 50), search })}>{t("previousStudents")}</button>
								<button type="button" disabled={isFetching || search !== studentQuery.trim() || offset + 50 >= listing.totalStudentCount} onClick={() => setPage({ offset: offset + 50, search })}>{t("nextStudents")}</button>
							</div>
						) : null}
					</section>
				);
			}) : (
				<div className={styles.emptyState}>
					<p>{t("gameUnavailableDescription")}</p>
				</div>
			)}
		</main>
	);
}

function formatNumber(value: number, locale: string): string {
	return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}

function PowerScoreLeaderboard({ listing, sectionId }: { listing: InstructorSectionGameListingResponseDto; sectionId: string }) {
	const t = useTranslations("instructor");
	const locale = useLocale();
	const levelList = listing.progressStructure?.sectionList.filter((level) =>
		level.metricList.some((metric) => metric.key === "powerScore" && metric.pointsPossible === undefined),
	) ?? [];
	const [open, setOpen] = useState(false);
	const [selectedIndex, setSelectedIndex] = useState("");
	const sectionIndex = selectedIndex || levelList[0]?.sectionIndex || "";
	const { currentData, isError, isFetching, refetch } = useGetInstructorPowerScoreLeaderboardQuery(
		{ sectionId, listingId: listing.id, sectionIndex },
		{ skip: !open || !sectionIndex, refetchOnMountOrArgChange: true },
	);
	if (!levelList.length) {
		return null;
	}

	return (
		<details className={styles.gradingDisclosure} onToggle={(event) => setOpen(event.currentTarget.open)}>
			<summary><strong>{t("powerScoreLeaderboard")}</strong></summary>
			<label>{t("leaderboardLevel")}
				<select value={sectionIndex} onChange={(event) => setSelectedIndex(event.target.value)}>
					{levelList.map((level) => <option key={level.sectionIndex} value={level.sectionIndex}>{level.label}</option>)}
				</select>
			</label>
			{isFetching ? <p role="status">{t("leaderboardLoading")}</p> : null}
			{isError ? <button type="button" onClick={() => refetch()}>{t("tryAgain")}</button> : null}
			{currentData?.length ? (
				<div className={styles.tableWrap}>
					<table className={styles.table}>
						<thead><tr><th scope="col">{t("leaderboardRank")}</th><th scope="col">{t("student")}</th><th scope="col">{t("powerScore")}</th></tr></thead>
						<tbody>{currentData.map((entry, index) => (
							<tr key={index}>
								<td>{entry.rank}</td>
								<td>{[entry.firstName, entry.lastName].filter(Boolean).join(" ") || t("student")}</td>
								<td>{formatNumber(entry.powerScore, locale)}</td>
							</tr>
						))}</tbody>
					</table>
				</div>
			) : currentData && <p>{t("leaderboardEmpty")}</p>}
		</details>
	);
}

function GradingRuleEditor({
	sectionId,
	listing,
	onSaved,
}: {
	sectionId: string;
	listing: InstructorSectionGameListingResponseDto;
	onSaved: () => void;
}) {
	const t = useTranslations("instructor");
	const currentConfig = listing.gradingRule?.config;
	const progressSchemaVersion = listing.progressStructure?.schemaVersion ?? currentConfig?.progressSchemaVersion ?? 1;
	const sectionOptionList = listing.progressStructure?.sectionList ?? [];
	const pointSectionList = sectionOptionList.filter((section) => section.metricList.some((metric) => metric.pointsPossible !== undefined));
	const [method, setMethod] = useState<CreateInstructorSectionGameGradingRuleRequestDto["method"]>(
		currentConfig?.method ?? (pointSectionList.length ? "points" : "completion_threshold"),
	);
	const [sectionIndexList, setSectionIndexList] = useState<string[]>(currentConfig?.sectionIndexList ?? []);
	const [scoreMaximum, setScoreMaximum] = useState(currentConfig?.scoreMaximum ?? 100);
	const [completionThresholdPercent, setCompletionThresholdPercent] = useState(currentConfig?.completionThresholdPercent ?? 100);
	const [saved, setSaved] = useState(false);
	const [saveFailed, setSaveFailed] = useState(false);
	const [createRule, { isLoading }] = useInstructorCreateSectionGameGradingRuleMutation();
	const hasSectionSelectionConflict = (sectionIndex: string) => sectionIndexList.some((selectedSectionIndex) =>
		selectedSectionIndex !== sectionIndex
		&& (sectionIndex.startsWith(`${selectedSectionIndex}.`) || selectedSectionIndex.startsWith(`${sectionIndex}.`)),
	);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setSaved(false);
		setSaveFailed(false);
		try {
			await createRule({
				sectionId,
				sectionGameListingId: listing.id,
				createInstructorSectionGameGradingRuleRequestDto: {
					completionThresholdPercent: method === "completion_threshold" ? completionThresholdPercent : undefined,
					method,
					progressSchemaVersion,
					schemaVersion: 1,
					scoreMaximum,
					sectionIndexList,
				},
			}).unwrap();
			setSaved(true);
			onSaved();
		} catch {
			setSaveFailed(true);
		}
	}

	return (
		<form className={styles.gradingEditor} onSubmit={handleSubmit}>
			<div className={styles.gradingEditorHeading}>
				<div><h3>{t("gradingRule")}</h3></div>
				<p>{t("progressSchemaVersion", { version: progressSchemaVersion })}</p>
			</div>
			<div className={styles.gradingFields}>
				<label>{t("gradingMethod")}
					<select onChange={(event) => {
						const nextMethod = event.target.value as CreateInstructorSectionGameGradingRuleRequestDto["method"];
						setMethod(nextMethod);
						if (nextMethod === "points") {
							setSectionIndexList(sectionIndexList.filter((index) => pointSectionList.some((section) => section.sectionIndex === index)));
						}
					}} value={method}>
						<option disabled={!pointSectionList.length} value="points">{t("pointsToPercentage")}</option>
						<option value="completion_threshold">{t("completionThreshold")}</option>
					</select>
				</label>
				<label>{t("scoreMaximum")}
					<input min="0.01" onChange={(event) => setScoreMaximum(Number(event.target.value))} required step="any" type="number" value={scoreMaximum}/>
				</label>
				{method === "completion_threshold" ? (
					<label>{t("completionThresholdPercent")}
						<input max="100" min="0" onChange={(event) => setCompletionThresholdPercent(Number(event.target.value))} required step="any" type="number" value={completionThresholdPercent}/>
					</label>
				) : null}
			</div>
			{sectionOptionList.length ? (
				<fieldset className={styles.sectionChoices}>
					<legend>{t("sectionsToGrade")}</legend>
					{method === "completion_threshold" && <p>{t("completionSelectionHelp")}</p>}
					{(method === "points" ? pointSectionList : sectionOptionList).map((section) => {
						const isSelected = sectionIndexList.includes(section.sectionIndex);
						return (
							<label key={section.sectionIndex}>
								<input
									checked={isSelected}
									disabled={!isSelected && hasSectionSelectionConflict(section.sectionIndex)}
									onChange={(event) => setSectionIndexList(event.target.checked
										? [...sectionIndexList, section.sectionIndex]
										: sectionIndexList.filter((selectedSectionIndex) => selectedSectionIndex !== section.sectionIndex))}
									type="checkbox"
								/>
								<span>{section.label}</span>
							</label>
						);
					})}
				</fieldset>
			) : null}
			<div className={styles.gradingEditorActions}>
				<button disabled={isLoading || (method === "points" && sectionIndexList.length === 0)} type="submit">
					{isLoading ? <RefreshCw className={styles.spin} aria-hidden="true"/> : saved ? <Check aria-hidden="true"/> : <Save aria-hidden="true"/>}
					{isLoading ? t("savingGradingRule") : saved ? t("gradingRuleSaved") : t("publishGradingRule")}
				</button>
				{saveFailed ? <span role="alert">{t("gradingRuleSaveFailed")}</span> : null}
			</div>
		</form>
	);
}