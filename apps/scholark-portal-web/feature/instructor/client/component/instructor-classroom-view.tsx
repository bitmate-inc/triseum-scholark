"use client";

import {
	AlertCircle,
	ArrowLeft,
	ArrowRight,
	Check,
	RefreshCw,
	Save
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type FormEvent,useState } from "react";

import styles from "../../../../asset/style/instructor.module.css";
import { Link } from "../../../../i18n/navigation";
import {
	type CreateInstructorClassroomGameGradingRuleRequestDto,
	type InstructorClassroomGameListingResponseDto,
	useInstructorCreateClassroomGameGradingRuleMutation,
	useInstructorGetClassroomQuery,
} from "../../../api/client/api/generated-api";
import { StudentDetailsDialog } from "./student-details-dialog";

export function InstructorClassroomView({ classroomId, gameListingId }: { classroomId: string; gameListingId?: string }) {
	const locale = useLocale();
	const t = useTranslations("instructor");
	const { data, error, isLoading, refetch } = useInstructorGetClassroomQuery({ classroomId });
	const [studentQuery, setStudentQuery] = useState("");
	const [progressFilter, setProgressFilter] = useState("all");

	if (isLoading) {
		return <main className={styles.page}><div className={styles.state}><RefreshCw className={styles.spin} aria-hidden="true"/><p>{t("loadingClassroom")}</p></div></main>;
	}

	if (error || !data) {
		return (
			<main className={styles.page}>
				<div className={styles.state} role="alert">
					<AlertCircle aria-hidden="true"/>
					<h1>{t("classroomUnavailable")}</h1>
					<p>{t("classroomLoadFailed")}</p>
					<button className={styles.retryButton} onClick={() => refetch()} type="button">{t("tryAgain")}</button>
				</div>
			</main>
		);
	}

	const { classroom, classroomGameListingList } = data;
	if (!gameListingId) {
		return (
			<main className={styles.page}>
				<Link className={styles.backLink} href="/instructor"><ArrowLeft aria-hidden="true"/>{t("backToClassrooms")}</Link>
				<header className={styles.pageHeader}>
					<div>
						<p className={styles.kicker}>{classroom.institution.name}</p>
						<h1>{classroom.name}</h1>
						<p className={styles.description}>{t("classroomDetails", { code: classroom.code })}</p>
					</div>
					<p className={styles.count}>{t("gameCount", { count: classroomGameListingList.length })}</p>
				</header>
				{classroomGameListingList.length ? (
					<ul className={styles.gameList}>
						{classroomGameListingList.map((listing) => (
							<li key={listing.id}>
								<Link className={styles.gameListLink} href={`/instructor/classrooms/${classroom.id}/games/${listing.id}`}>
									<span><strong>{listing.gameTitle}</strong><span>{t("publisherVersion", { version: listing.publisherVersion })}</span></span>
									<span>{t("studentCount", { count: listing.studentList.length })}<ArrowRight aria-hidden="true"/></span>
								</Link>
							</li>
						))}
					</ul>
				) : <div className={styles.emptyState}><h2>{t("noGames")}</h2><p>{t("noGamesDescription")}</p></div>}
			</main>
		);
	}

	const selectedGameList = classroomGameListingList.filter((listing) => listing.id === gameListingId);

	return (
		<main className={styles.page}>
			<Link className={styles.backLink} href={`/instructor/classrooms/${classroom.id}`}><ArrowLeft aria-hidden="true"/>{t("backToClassroom")}</Link>
			<header className={styles.pageHeader}>
				<div>
					<p className={styles.kicker}>{classroom.name}</p>
					<h1>{selectedGameList[0]?.gameTitle ?? t("gameUnavailable")}</h1>
					{selectedGameList[0] ? <p className={styles.description}>{t("publisherVersion", { version: selectedGameList[0].publisherVersion })}</p> : null}
				</div>
			</header>

			{selectedGameList.some((listing) => listing.studentList.length > 0) ? (
				<div className={styles.rosterFilters}>
					<label>{t("searchStudents")}
						<input onChange={(event) => setStudentQuery(event.target.value)} placeholder={t("searchStudentsPlaceholder")} type="search" value={studentQuery}/>
					</label>
					<label>{t("filterProgress")}
						<select onChange={(event) => setProgressFilter(event.target.value)} value={progressFilter}>
							<option value="all">{t("allProgress")}</option>
							<option value="unreported">{t("progressUnavailable")}</option>
							<option value="incomplete">{t("progressBelowFull")}</option>
							<option value="complete">{t("progressFull")}</option>
						</select>
					</label>
				</div>
			) : null}

			{selectedGameList.length ? selectedGameList.map((listing) => {
				const search = studentQuery.trim().toLocaleLowerCase(locale);
				const studentList = listing.studentList.filter((student) => {
					const nameAndEmail = [student.firstName, student.lastName, student.email].filter(Boolean).join(" ").toLocaleLowerCase(locale);
					const progress = student.progress?.summary?.completionPercent;
					const matchesProgress = progressFilter === "all"
						|| (progressFilter === "unreported" && progress == null)
						|| (progressFilter === "incomplete" && progress != null && progress < 100)
						|| (progressFilter === "complete" && progress != null && progress >= 100);
					return (!search || nameAndEmail.includes(search)) && matchesProgress;
				}).sort((first, second) => {
					const firstName = [first.lastName, first.firstName, first.email].filter(Boolean).join(" ");
					const secondName = [second.lastName, second.firstName, second.email].filter(Boolean).join(" ");
					return firstName.localeCompare(secondName, locale);
				});
				return (
					<section className={styles.gameSection} key={listing.id}>
						<header className={styles.gameHeader}>
							<h2>{t("students")}</h2>
							<p className={styles.count}>{search || progressFilter !== "all" ? t("filteredStudentCount", { shown: studentList.length, total: listing.studentList.length }) : t("studentCount", { count: listing.studentList.length })}</p>
						</header>
						<details className={styles.gradingDisclosure}>
							<summary><strong>{t("gradingRule")}</strong><span>{listing.isGradingFinalized ? t("gradingFinalized") : listing.gradingRule ? t("gradingRevision", { revision: listing.gradingRule.revision }) : t("gradingRuleMissing")}</span></summary>
							<GradingRuleEditor classroomId={classroom.id} isGradingFinalized={listing.isGradingFinalized} listing={listing} onSaved={() => refetch()}/>
						</details>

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
													<td data-label={t("details")}><StudentDetailsDialog listing={listing} student={student} studentName={studentName}/></td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
						) : (
							<p className={styles.emptyInline}>{listing.studentList.length ? t("noMatchingStudents") : t("noStudents")}</p>
						)}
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

function GradingRuleEditor({
	classroomId,
	isGradingFinalized,
	listing,
	onSaved,
}: {
	classroomId: string;
	isGradingFinalized: boolean;
	listing: InstructorClassroomGameListingResponseDto;
	onSaved: () => void;
}) {
	const t = useTranslations("instructor");
	const currentConfig = listing.gradingRule?.config;
	const progressSchemaVersion = listing.studentList.find((student) => student.progress)?.progress?.schemaVersion ?? currentConfig?.progressSchemaVersion ?? 1;
	const sectionOptionList = listing.progressStructure?.sectionList ?? [];
	const [method, setMethod] = useState<CreateInstructorClassroomGameGradingRuleRequestDto["method"]>(currentConfig?.method ?? "points");
	const [sectionIndexList, setSectionIndexList] = useState<string[]>(currentConfig?.sectionIndexList ?? []);
	const [scoreMaximum, setScoreMaximum] = useState(currentConfig?.scoreMaximum ?? 100);
	const [completionThresholdPercent, setCompletionThresholdPercent] = useState(currentConfig?.completionThresholdPercent ?? 100);
	const [saved, setSaved] = useState(false);
	const [saveFailed, setSaveFailed] = useState(false);
	const [createRule, { isLoading }] = useInstructorCreateClassroomGameGradingRuleMutation();
	const hasSectionSelectionConflict = (sectionIndex: string) => sectionIndexList.some((selectedSectionIndex) =>
		selectedSectionIndex !== sectionIndex
		&& (sectionIndex.startsWith(`${selectedSectionIndex}.`) || selectedSectionIndex.startsWith(`${sectionIndex}.`)),
	);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isGradingFinalized) {
			return;
		}
		setSaved(false);
		setSaveFailed(false);
		try {
			await createRule({
				classroomId,
				classroomGameListingId: listing.id,
				createInstructorClassroomGameGradingRuleRequestDto: {
					completionThresholdPercent: method === "completion_threshold" ? completionThresholdPercent : undefined,
					method,
					progressSchemaVersion,
					schemaVersion: 1,
					scoreMaximum,
					sectionIndexList: method === "points" ? sectionIndexList : [],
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
				<div><h3>{t("gradingRule")}</h3>{isGradingFinalized ? <span>{t("gradingFinalized")}</span> : listing.gradingRule ? <span>{t("gradingRevision", { revision: listing.gradingRule.revision })}</span> : null}</div>
				<p>{t("progressSchemaVersion", { version: progressSchemaVersion })}</p>
			</div>
			<div className={styles.gradingFields}>
				<label>{t("gradingMethod")}
					<select disabled={isGradingFinalized} onChange={(event) => setMethod(event.target.value as CreateInstructorClassroomGameGradingRuleRequestDto["method"])} value={method}>
						<option value="points">{t("pointsToPercentage")}</option>
						<option value="completion_threshold">{t("completionThreshold")}</option>
					</select>
				</label>
				<label>{t("scoreMaximum")}
					<input disabled={isGradingFinalized} min="0.01" onChange={(event) => setScoreMaximum(Number(event.target.value))} required step="any" type="number" value={scoreMaximum}/>
				</label>
				{method === "completion_threshold" ? (
					<label>{t("completionThresholdPercent")}
						<input disabled={isGradingFinalized} max="100" min="0" onChange={(event) => setCompletionThresholdPercent(Number(event.target.value))} required step="any" type="number" value={completionThresholdPercent}/>
					</label>
				) : null}
			</div>
			{method === "points" ? (
				<fieldset className={styles.sectionChoices} disabled={isGradingFinalized}>
					<legend>{t("sectionsToGrade")}</legend>
					{sectionOptionList.length ? sectionOptionList.map((section) => {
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
					}) : <p>{t("sectionsUnavailable")}</p>}
				</fieldset>
			) : null}
			<div className={styles.gradingEditorActions}>
				<button disabled={isLoading || isGradingFinalized || (method === "points" && sectionIndexList.length === 0)} type="submit">
					{isLoading ? <RefreshCw className={styles.spin} aria-hidden="true"/> : saved ? <Check aria-hidden="true"/> : <Save aria-hidden="true"/>}
					{isLoading ? t("savingGradingRule") : saved ? t("gradingRuleSaved") : t("publishGradingRule")}
				</button>
				{saveFailed ? <span role="alert">{t("gradingRuleSaveFailed")}</span> : null}
			</div>
		</form>
	);
}