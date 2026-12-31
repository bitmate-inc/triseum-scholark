"use client";

import { Button } from "@repo/ui/button";
import { Modal } from "@repo/ui/modal";
import {
	AlertCircle,
	ArrowLeft,
	BookOpen,
	Copy,
	RefreshCw,
} from "lucide-react";
import {
	useFormatter,
	useLocale,
	useTranslations
} from "next-intl";
import { useEffect, useState } from "react";

import styles from "../../../../asset/style/instructor.module.css";
import { getPathname,Link } from "../../../../i18n/navigation";
import { getApiErrorMessage } from "../../../auth/client/lib/api-error";
import { GameVersionSupportBadge } from "../../../catalog/client/component/game-version-support-badge";
import { useDebouncedValue } from "../../../catalog/client/hook/use-debounced-value";
import { formatListingPrice } from "../../../catalog/shared/model/game";
import { creditLabel,isCompletionCredit } from "../../../education/shared/grading";
import { Requirements } from "../../../education/shared/requirements";
import { InstructorGameResources } from "../../../game-documents/client/resource-list";
import {
	useEmailSectionAcquisitionLinkMutation,
	useGetInstructorAcquisitionLinksQuery,
	useGetInstructorProgressStatisticsQuery,
	useGetInstructorRosterQuery,
} from "../api/instructor-roster-api";
import { GradingRuleEditor } from "./grading-rule-editor";
import { SectionInvite } from "./section-invite";
import { StudentDetailsDialog } from "./student-details-dialog";

export function InstructorSectionView({ sectionId, gameListingId, suffix }: { sectionId: string; gameListingId: string; suffix: string }) {
	const locale = useLocale();
	const t = useTranslations("instructor");
	const library = useTranslations("library");
	const format = useFormatter();
	const catalog = useTranslations("catalog");
	const [tab, setTab] = useState<"students" | "classProgress">("students");
	const [sortBy, setSortBy] = useState<"student" | "progress" | "lastReport">("student");
	const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
	const [panel, setPanel] = useState<"grading" | "access">();
	const [gradingDirty, setGradingDirty] = useState(false);
	const [gradingBusy, setGradingBusy] = useState(false);
	const [gradingSaved, setGradingSaved] = useState(false);
	const [studentQuery, setStudentQuery] = useState("");
	const [progressFilter, setProgressFilter] = useState("all");
	const search = useDebouncedValue(studentQuery.trim(), 300);
	const [page, setPage] = useState({ offset: 0, search: "" });
	const offset = page.search === search ? page.offset : 0;
	const { data, currentData, error, isLoading, isFetching, refetch, fulfilledTimeStamp } = useGetInstructorRosterQuery({
		sectionId, listingId: gameListingId, offset, search, progress: progressFilter, sortBy, sortDirection,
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

	if (!data) {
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
	const listing = selectedGameList[0];

	const config = listing?.gradingRule?.config;
	const rule = config && {
		...config,
		levelList: config.sectionIndexList.map((sectionIndex) => ({
			sectionIndex,
			label: listing?.progressStructure?.sectionList.find((level) => level.sectionIndex === sectionIndex)?.label ?? sectionIndex,
			points: config.levelPoints?.[sectionIndex],
		})),
	};
	const gradingNeedsReview = Boolean(listing?.gradingRule && !listing.isGradingFinalized
		&& listing.gradingRule.config.progressSchemaVersion !== listing.progressStructure?.schemaVersion);

	return (
		<main className={styles.page}>
			<Link className={styles.backLink} href={`/instructor/sections/${section.id}${suffix}`}><ArrowLeft aria-hidden="true"/>{t("backToSection")}</Link>
			<header className={styles.assignmentHeader}>
				<p className={styles.assignmentSection}>
					<BookOpen aria-hidden="true"/>
					<span>{t("section")}</span>
					<strong>{section.name}</strong>
				</p>
				<h1>
					<span>{listing?.gameTitle ?? t("gameUnavailable")}</span>
					{listing?.publisherVersion && <span className={styles.assignmentVersion}>{listing.publisherVersion}</span>}
					<GameVersionSupportBadge supportedUntil={listing?.supportedUntil}/>
				</h1>
				{listing && <p className={styles.description}>{t("cutoff", { date: format.dateTime(new Date(listing.endAt), { dateStyle: "medium", timeStyle: "short" }) })} · {listing.designatedPayor === "institution" ? library("institutionFunded") : listing.price ? formatListingPrice(listing.price, locale) : library("studentPaid")}</p>}
				{listing && <div className={styles.assignmentStatus}><Requirements rule={rule}/></div>}
				{listing?.isPreviousRevision && <p className={styles.description}>{t("previousListingTerms")}</p>}
			</header>

			{listing && <div className={styles.assignmentActions} role="group" aria-label={t("assignmentActions")}>
				<Button size="sm" type="button" onClick={(event) => {
					event.currentTarget.focus();
					setGradingSaved(false);
					setGradingDirty(false);
					setPanel("grading");
				}}>{t("editGradingRule")}</Button>
				<Button size="sm" type="button" variant="outline" onClick={(event) => { event.currentTarget.focus(); setPanel("access"); }}>{t("manageAccess")}</Button>

			</div>}

			{listing && listing.reportingCount === 0 && <p className={styles.assignmentStatus}>{t("reportingUnknown")} <Link className={styles.openLink} href={`/support?${new URLSearchParams({ gameTitle: listing.gameTitle, gameVersion: listing.publisherVersion, sectionName: section.name })}`}>{t("setupHelp")}</Link></p>}
			{gradingNeedsReview && <p className={styles.assignmentStatus}>{t("gradingNeedsReview")}</p>}
			{listing?.isGradeCalculationPending && !gradingNeedsReview && <p className={styles.assignmentStatus}>{t("gradingCalculating")}</p>}
			{gradingSaved && !gradesPending && <p className={styles.assignmentStatus} role="status">{t("gradingRuleSaved")}</p>}
			{panel === "grading" && listing && <Modal title={t("editGradingRule")} description={`${listing.gameTitle} · ${section.name}`} closeLabel={library("closeDetails")} onClose={() => setPanel(undefined)} busy={gradingBusy}
				discard={gradingDirty ? { message: t("discardGradingMessage"), keepLabel: t("keepEditing"), discardLabel: t("discardChanges") } : undefined}>
				<GradingRuleEditor sectionId={section.id} listing={listing} onEdited={() => setGradingDirty(true)} onSavingChange={setGradingBusy} onSaved={() => {
					setGradingDirty(false);
					setGradingSaved(true);
					setPanel(undefined);
					void refetch();
				}}/>
			</Modal>}
			{panel === "access" && listing && <Modal title={t("manageAccess")} description={`${listing.gameTitle} · ${section.name}`} closeLabel={library("closeDetails")} onClose={() => setPanel(undefined)}>
				<p className={styles.accessHint}>{t("accessWindow", { start: format.dateTime(new Date(listing.startAt), { dateStyle: "medium" }), end: format.dateTime(new Date(listing.endAt), { dateStyle: "medium" }) })} · {listing.price ? formatListingPrice(listing.price, locale) : library("institutionFunded")}</p>
				<h3>{t("preview")}</h3><p className={styles.accessHint}>{t("studentInstructions")}</p>
				<Requirements rule={rule} detailed/>
				<AcquisitionLinks sectionId={sectionId} listingId={gameListingId} canCreateInvite={listing.canCreateInvite}/>
			</Modal>}
			{listing && <InstructorGameResources listingId={gameListingId}/>}
			{listing && <div className={styles.viewToolbar}>
				<div className={styles.viewChoices} role="group">
					{(["students", "classProgress"] as const).map((value) => <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)}>{t(value)}</button>)}
				</div>
				<p className={styles.count}>{t("studentsWithAccess")} · {listing.studentCount} · {t("reporting", { count: listing.reportingCount })}</p>
			</div>}
			{listing && tab === "classProgress" && <ProgressStatistics sectionId={sectionId} listingId={gameListingId}/>}
			{tab === "students" && <div className={styles.updateState}>
				{(isFetching || search !== studentQuery.trim()) && <p role="status">{catalog("updatingResults")}</p>}
				{error && <p role="alert">{fulfilledTimeStamp ? library("refreshFailed", { date: format.dateTime(new Date(fulfilledTimeStamp), { timeStyle: "short" }) }) : t("sectionLoadFailed")} <button type="button" onClick={() => void refetch()}>{t("tryAgain")}</button></p>}
			</div>}
			{tab === "students" && (selectedGameList.length ? selectedGameList.map((listing) => {
				const studentList = listing.studentList;
				return (
					<section className={`${styles.gameSection} ${styles.assignmentRoster}`} key={listing.id}>
						<header className={styles.gameHeader}>
							<h2>{t("students")}</h2>
							<p className={styles.count}>{currentData && studentList.length > 0 && t("range", { from: offset + 1, to: offset + studentList.length, total: listing.totalStudentCount })}</p>
						</header>
						{listing.studentCount > 0 || studentQuery || progressFilter !== "all" ? (
							<div className={styles.rosterFilters}>
								<label>{t("searchStudents")}
									<input maxLength={200} onChange={(event) => setStudentQuery(event.target.value)} placeholder={t("searchStudentsPlaceholder")} type="search" value={studentQuery}/>
								</label>
								<label>{t("filterProgress")}
									<select onChange={(event) => { setProgressFilter(event.target.value); setPage({ offset: 0, search }); }} value={progressFilter}>
										<option value="all">{t("allProgress")}</option>
										<option value="unknown">{t("progressUnknown")}</option>
										<option value="incompatible">{t("progressIncompatible")}</option>
										<option value="unreported">{t("noReport")}</option>
										<option value="incomplete">{t("progressBelowFull")}</option>
										<option value="complete">{t("progressFull")}</option>
									</select>
								</label>
								<label>{t("sortBy")}<select value={sortBy} onChange={(event) => {
									const value = event.target.value as typeof sortBy;
									setSortBy(value);
									setSortDirection(value === "student" ? "asc" : "desc");
									setPage({ offset: 0, search });
								}}>
									{(["student", "progress", "lastReport"] as const).map((value) => <option value={value} key={value}>{t(value)}</option>)}
								</select></label>
								<label>{t("sortDirection")}<select value={sortDirection} onChange={(event) => {
									setSortDirection(event.target.value as typeof sortDirection);
									setPage({ offset: 0, search });
								}}>
									<option value="asc">{t("asc")}</option><option value="desc">{t("desc")}</option>
								</select></label>
							</div>
						) : null}

						{studentList.length ? (
							<div className={styles.tableWrap}>
								<table className={`${styles.table} ${styles.studentTable}`}>
									<thead>
										<tr>
											<th scope="col">{t("student")}</th>
											<th scope="col">{t("progress")}</th>
											<th scope="col">{t("lastReport")}</th>
											<th scope="col">{t("grade")}</th>
											<th scope="col">{t("details")}</th>
										</tr>
									</thead>
									<tbody>
										{studentList.map((student) => {
											const fullName = [student.firstName, student.lastName].filter(Boolean).join(" ");
											const studentName = fullName || t("student");
											const progress = student.progress?.summary?.completionPercent ?? (student.progress?.summary?.completed ? 100 : undefined);
											const grade = student.gradeResult;
											const gradeResult = grade?.content;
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
													<td data-label={t("lastReport")}>{student.progress ? format.dateTime(new Date(student.progress.updatedAt), { dateStyle: "medium", timeStyle: "short" }) : t("noReport")}</td>
													<td data-label={t("grade")}>
														{gradeResult ? (
															<div className={styles.gradeCell}>
																<strong>{gradeResult.scoreGiven == null
																	? t("gradeUnavailable")
																	: `${formatNumber(gradeResult.scoreGiven, locale)} / ${formatNumber(gradeResult.scoreMaximum, locale)}`}</strong>
																<span className={styles.gradeStatus} data-final={grade.isFinal === true}>{library(grade.isFinal ? "finalGrade" : "liveGrade")}</span>
																{(gradeResult.letterGrade || gradeResult.passFail) && <span className={styles.gradeOutcome}>
																	{isCompletionCredit(listing.gradingRule?.config) && gradeResult.passFail ? library(creditLabel(gradeResult.passFail, grade.isFinal)) : gradeResult.letterGrade ?? (gradeResult.passFail && library(gradeResult.passFail))}
																</span>}
																<span className={styles.gradeProgressStatus}>{t(`gradingStatus.${gradeResult.gradingProgress}`)}</span>
															</div>
														) : <span className={styles.progressUnavailable}>{student.gradeCalculationState === "pending" ? t("gradingCalculating")
															: student.gradeCalculationState === "needs_review" ? t("reviewGrade")
																: listing.gradingRule ? t("gradePending") : t("gradingRuleMissing")}</span>}
													</td>
													<td data-label={t("details")}><StudentDetailsDialog sectionId={section.id} listing={listing} student={student} studentName={studentName}/></td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
						) : (
							currentData && !isFetching && <p className={styles.emptyInline}>{search || progressFilter !== "all" ? t("noMatchingStudents") : t("noStudents")}</p>
						)}
						{listing.totalStudentCount > 50 || offset > 0 ? (
							<div className={styles.rosterFilters}>
								<Button variant="outline" size="sm" type="button" disabled={!currentData || isFetching || search !== studentQuery.trim() || offset === 0} onClick={() => setPage({ offset: Math.max(0, offset - 50), search })}>{t("previousStudents")}</Button>
								<Button variant="outline" size="sm" type="button" disabled={!currentData || isFetching || search !== studentQuery.trim() || offset + 50 >= listing.totalStudentCount} onClick={() => setPage({ offset: offset + 50, search })}>{t("nextStudents")}</Button>
							</div>
						) : null}
					</section>
				);
			}) : (
				<div className={styles.emptyState}>
					<p>{t("gameUnavailableDescription")}</p>
				</div>
			))}
		</main>
	);
}

function ProgressStatistics({ sectionId, listingId }: { sectionId: string; listingId: string }) {
	const t = useTranslations("instructor");
	const { currentData: data, isError, isFetching, refetch } = useGetInstructorProgressStatisticsQuery({ sectionId, listingId }, { pollingInterval: 30000 });
	return <section className={styles.classProgress} aria-label={t("classProgress")}>
		<h2>{t("classProgress")}</h2>
		{isFetching && <p role="status">{t("loadingSection")}</p>}
		{isError && <p role="alert">{t("sectionLoadFailed")} <button type="button" onClick={() => void refetch()}>{t("tryAgain")}</button></p>}
		{data && <>
			<p>{t("studentsReporting", { count: data.reportingCount, total: data.studentCount })}</p>
			{data.studentCount > 0 && data.levels.length > 0 ? <CompletionChart levels={data.levels} studentCount={data.studentCount}/> : <p>{t("noClassProgress")}</p>}
		</>}
	</section>;
}

function CompletionChart({ levels, studentCount }: {
	levels: { sectionIndex: string; label: string; completedCount: number }[];
	studentCount: number;
}) {
	const t = useTranslations("instructor");
	const locale = useLocale();
	const width = Math.max(720, levels.length * 98 + 60);
	const height = 190;
	const left = 44;
	const right = width - 18;
	const top = 26;
	const baseline = height - 33;
	const slotWidth = (right - left) / levels.length;
	const barWidth = Math.min(42, slotWidth * 0.6);
	const yFor = (count: number) => baseline - (baseline - top) * count / studentCount;
	const middle = Math.floor(studentCount / 2);
	const ticks = middle > 0 ? [0, middle, studentCount] : [0, studentCount];

	return <div className={styles.completionChart}>
		<figure>
			<figcaption>
				<span>{t("completionByLevel")}</span>
				<span className={styles.chartLegend}><i aria-hidden="true"/>{t("chartTotalStudents", { count: studentCount })}</span>
			</figcaption>
			<div className={styles.chartScroll}>
				<svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
					{ticks.map((tick) => {
						const y = yFor(tick);
						return <g key={tick}>
							{tick !== studentCount && <line x1={left} x2={right} y1={y} y2={y} className={styles.chartGrid}/>}
							<text x={left - 8} y={y + 4} textAnchor="end">{formatNumber(tick, locale)}</text>
						</g>;
					})}
					{levels.map(({ sectionIndex, label, completedCount }, index) => {
						const x = left + slotWidth * (index + 0.5);
						const y = yFor(completedCount);
						return <g key={sectionIndex}>
							<title>{label} · {t("studentsCompleted", { count: completedCount, total: studentCount })}</title>
							{completedCount > 0 && <rect x={x - barWidth / 2} y={y} width={barWidth} height={baseline - y} rx="2" className={styles.chartBar}/>}
							<text x={x} y={y - 7} textAnchor="middle" className={styles.chartCount}>{formatNumber(completedCount, locale)}</text>
							<text x={x} y={height - 13} textAnchor="middle">{label.length > 12 ? `${label.slice(0, 11)}…` : label}</text>
						</g>;
					})}
					<line x1={left} x2={right} y1={top} y2={top} className={styles.chartTotalLine}/>
				</svg>
			</div>
		</figure>
		<ul className={`${styles.levelCounts} min-[850px]:sr-only`}>
			{levels.map(({ sectionIndex, label, completedCount }) => <li key={sectionIndex}>
				<strong>{label}</strong>
				<span>{t("studentsCompleted", { count: completedCount, total: studentCount })}</span>
				<div aria-hidden="true"><div style={{ width: `${100 * completedCount / studentCount}%` }}/></div>
			</li>)}
		</ul>
	</div>;
}

function AcquisitionLinks({ sectionId, listingId, canCreateInvite }: { sectionId: string; listingId: string; canCreateInvite: boolean }) {
	const t = useTranslations("instructor");
	const locale = useLocale();
	const format = useFormatter();
	const { currentData: data, isError, isFetching, refetch } = useGetInstructorAcquisitionLinksQuery({ sectionId, listingId }, { refetchOnMountOrArgChange: true, pollingInterval: 30000 });
	const [copyStatus, setCopyStatus] = useState<{ target: string; status: "copied" | "copyFailed" }>();
	const [email, setEmail] = useState("");
	const [emailStatus, setEmailStatus] = useState<{ ok: boolean; text: string }>();
	const [send, { isLoading: isSending }] = useEmailSectionAcquisitionLinkMutation();
	const path = `/section/listing/${listingId}/acquire`;

	async function copy(target: string, code?: string) {
		const pathname = getPathname({ locale, href: path });
		const url = new URL(pathname, window.location.origin);
		if (code) url.hash = new URLSearchParams({ code }).toString();
		try {
			await navigator.clipboard.writeText(url.href);
			setCopyStatus({ target, status: "copied" });
		} catch {
			setCopyStatus({ target, status: "copyFailed" });
		}
	}

	return <div className={styles.accessTools}>
		{!data && isFetching && <p role="status">{t("loadingSection")}</p>}
		{isError && <div className={styles.accessStatus} role="alert">
			<p>{t("sectionLoadFailed")}</p>
			<Button size="sm" type="button" variant="outline" onClick={() => void refetch()}>{t("tryAgain")}</Button>
		</div>}
		{data && !data.canEmail && <p role="status">{t("sharingUnavailable")}</p>}
		{data?.canEmail && !isError && <section className={`${styles.accessGroup} ${styles.accessShare}`}>
			<div className={styles.accessRow}>
				<div>
					<h3>{t("acquisitionLinks")}</h3>
					<p className={styles.accessHint}>{t(data.designatedPayor === "student" ? "studentAccessHint" : "institutionAccessHint")}</p>
				</div>
				<Button variant="outline" size="sm" type="button" onClick={() => void copy("share")}>
					<Copy aria-hidden="true"/>{t(data.designatedPayor === "student" ? "copyAcquisitionLink" : "copyCodeEntryLink")}
				</Button>
			</div>
			{copyStatus?.target === "share" && <p className={styles.accessHint} role="status">{t(copyStatus.status)}</p>}
		</section>}
		{data?.canEmail && !isError && <form aria-label={t("inviteEmailSend")} className={styles.acquisitionEmail} onSubmit={async (event) => {
			event.preventDefault();
			if (isSending) return;
			setEmailStatus(undefined);
			try {
				await send({ sectionId, listingId, email: email.trim(), locale: locale === "es" ? "es" : "en" }).unwrap();
				setEmail("");
				setEmailStatus({ ok: true, text: t("inviteEmailSent") });
			} catch (error) {
				const fallback = t("inviteEmailFailed");
				setEmailStatus({ ok: false, text: getApiErrorMessage(error, { generic: fallback, request: fallback }) });
			}
		}}>
			<h3>{t("inviteEmailSend")}</h3>
			{data.designatedPayor === "institution" && <p className={styles.accessHint}>{t("inviteEmailRestriction")}</p>}
			<div className={styles.accessFormRow}>
				<label>{t("inviteEmailRecipient")}
					<input type="email" autoComplete="email" value={email} required maxLength={254} onChange={(event) => { setEmail(event.target.value); setEmailStatus(undefined); }}/>
				</label>
				<Button size="sm" type="submit" disabled={isSending}>{t(isSending ? "inviteEmailSending" : "sendInvite")}</Button>
			</div>
			{emailStatus && <p className={styles.accessHint} role={emailStatus.ok ? "status" : "alert"}>{emailStatus.text}</p>}
		</form>}
		{data?.designatedPayor === "institution" && !isError && <section className={styles.accessGroup}>
			<h3>{t("acquisitionCodes")}</h3>
			{data.codeList.length ? <ul className={styles.accessCodes}>{data.codeList.map((entry) => <li key={entry.id}>
				<div className={styles.accessRow}>
					<div>
						<code>{entry.code ?? t("legacyCode", { suffix: entry.codeSuffix })}</code>
						<p className={styles.accessHint}>{t("codeUses", { count: entry.usedCount })} · {t("accessCodeExpires", {
							date: format.dateTime(new Date(entry.expiresAt), { dateStyle: "medium" }),
						})}</p>
					</div>
					{entry.code && data.canEmail && !isError && <Button variant="outline" size="sm" type="button" onClick={() => void copy(entry.id, entry.code)}>
						<Copy aria-hidden="true"/>{t("copyAcquisitionLink")}
					</Button>}
				</div>
				{copyStatus?.target === entry.id && <p className={styles.accessHint} role="status">{t(copyStatus.status)}</p>}
			</li>)}</ul> : <p className={styles.accessHint}>{t("noAcquisitionCodes")}</p>}
			{canCreateInvite && data.canEmail && !isError && <SectionInvite sectionId={sectionId} listingId={listingId} onCreated={() => void refetch()}/>}
		</section>}
	</div>;
}

function formatNumber(value: number, locale: string): string {
	return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}
