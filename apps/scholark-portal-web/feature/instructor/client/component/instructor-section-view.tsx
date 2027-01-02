"use client";

import { Button } from "@repo/ui/button";
import { Modal } from "@repo/ui/modal";
import {
	AlertCircle,
	ChartColumn,
	ChevronRight,
	ClipboardCheck,
	Copy,
	Mail,
	Search,
	Users,
} from "lucide-react";
import {
	useFormatter,
	useLocale,
	useNow,
	useTranslations
} from "next-intl";
import { useEffect, useState } from "react";

import styles from "../../../../asset/style/instructor.module.css";
import portal from "../../../../asset/style/portal.module.css";
import { getPathname, Link } from "../../../../i18n/navigation";
import { getApiErrorMessage } from "../../../auth/client/lib/api-error";
import { GameVersionSupportBadge } from "../../../catalog/client/component/game-version-support-badge";
import { formatListingPrice } from "../../../catalog/shared/model/game";
import { GradeSummary } from "../../../education/shared/grade-summary";
import { isCompletionCredit } from "../../../education/shared/grading";
import { Requirements } from "../../../education/shared/requirements";
import { InstructorGameResources } from "../../../game-documents/client/resource-list";
import { PortalPagination } from "../../../layout/client/component/portal-pagination";
import { MobileSort, SortHeader } from "../../../layout/shared/component/table-sort";
import { InstructorLoading } from "../../shared/instructor-loading";
import {
	useEmailSectionAcquisitionLinkMutation,
	useGetInstructorAcquisitionLinksQuery,
	useGetInstructorRosterQuery,
} from "../api/instructor-roster-api";
import { ClassProgress } from "./class-progress";
import { GradingRuleEditor } from "./grading-rule-editor";
import { SectionInvite } from "./section-invite";
import { sectionTitle } from "./section-title";
import { StudentDetailsDialog } from "./student-details-dialog";

export function InstructorSectionView({ sectionId, gameListingId, suffix }: { sectionId: string; gameListingId: string; suffix: string }) {
	const locale = useLocale();
	const now = useNow({ updateInterval: 60_000 });
	const t = useTranslations("instructor");
	const library = useTranslations("library");
	const format = useFormatter();
	const catalog = useTranslations("catalog");
	const [tab, setTab] = useState<"students" | "classProgress">("students");
	const [sortBy, setSortBy] = useState<"student" | "progress" | "lastReport">("student");
	const [ascending, setAscending] = useState(true);
	const [panel, setPanel] = useState<"grading" | "access">();
	const [gradingDirty, setGradingDirty] = useState(false);
	const [gradingBusy, setGradingBusy] = useState(false);
	const [gradingSaved, setGradingSaved] = useState(false);
	const [studentQuery, setStudentQuery] = useState("");
	const [progressFilter, setProgressFilter] = useState("all");
	const [{ offset, search }, setPage] = useState({ offset: 0, search: "" });
	useEffect(() => {
		const nextSearch = studentQuery.trim();
		if (search === nextSearch) return;
		const timeout = window.setTimeout(() => setPage({ offset: 0, search: nextSearch }), 300);
		return () => window.clearTimeout(timeout);
	}, [search, studentQuery]);
	const { data, currentData, error, isLoading, isFetching, refetch, fulfilledTimeStamp } = useGetInstructorRosterQuery({
		sectionId, listingId: gameListingId, offset, search, progress: progressFilter, sortBy, sortDirection: ascending ? "asc" : "desc",
	}, { refetchOnMountOrArgChange: 10 });

	const gradesPending = data?.sectionGameListingList.some((listing) => listing.isGradeCalculationPending);
	useEffect(() => {
		if (!gradesPending) {
			return;
		}
		const timer = setInterval(() => { void refetch(); }, 3000);
		return () => clearInterval(timer);
	}, [gradesPending, refetch]);

	if (isLoading) {
		return <InstructorLoading/>;
	}

	if (!data) {
		return (
			<main className={portal.page}>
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
	const listing = sectionGameListingList.find((item) => item.id === gameListingId);
	const studentList = listing?.studentList ?? [];
	const busy = isFetching || search !== studentQuery.trim();
	const sort = {
		field: sortBy,
		ascending,
		onSort: (field: typeof sortBy, asc: boolean) => {
			setSortBy(field);
			setAscending(asc);
			setPage({ offset: 0, search });
		},
	};
	const columnList = (["student", "progress", "lastReport"] as const).map((column) => ({ column, label: t(column) }));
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
		<main className={portal.page}>
			<nav className={styles.crumb} aria-label={t("sections")}>
				<Link href={`/instructor${suffix}`}>{t("sections")}</Link>
				<ChevronRight size={14} aria-hidden="true"/>
				<Link href={`/instructor/sections/${section.id}${suffix}`}>{sectionTitle(section)}</Link>
			</nav>
			<header className={portal.heading}>
				<h1>
					{listing?.gameTitle ?? t("gameUnavailable")}
					{listing?.publisherVersion && <small className={styles.version}>{library("gameVersionLabel", { version: listing.publisherVersion })}</small>}
					<GameVersionSupportBadge supportedUntil={listing?.supportedUntil}/>
				</h1>
				{listing && <div className={styles.assignmentActions} role="group" aria-label={t("assignmentActions")}>
					<Button size="sm" type="button" variant={rule && !gradingNeedsReview ? "outline" : "default"} onClick={(event) => {
						event.currentTarget.focus();
						setGradingSaved(false);
						setPanel("grading");
					}}><ClipboardCheck aria-hidden="true"/>{t("editGradingRule")}</Button>
					<Button size="sm" type="button" variant={rule && !gradingNeedsReview ? "default" : "outline"} onClick={(event) => { event.currentTarget.focus(); setPanel("access"); }}>
						<Mail aria-hidden="true"/>{t("manageAccess")}
					</Button>
				</div>}
			</header>
			{listing && <dl className={styles.facts}>
				<div><dt>{library("requirements")}</dt><dd><Requirements rule={rule}/></dd></div>
				<div><dt>{library(Date.parse(listing.endAt) <= now.getTime() ? "gradeClosed" : "gradeCutoff")}</dt><dd>{format.dateTime(new Date(listing.endAt), { dateStyle: "medium", timeStyle: "short" })}</dd></div>
				<div><dt>{t(listing.designatedPayor === "student" && listing.price ? "studentPrice" : "funding")}</dt><dd>{listing.designatedPayor === "institution" ? library("institutionFunded") : listing.price ? formatListingPrice(listing.price, locale) : library("studentPaid")}</dd></div>
			</dl>}
			{listing?.isPreviousRevision && <p className={styles.assignmentStatus}>{t("previousListingTerms")}</p>}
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
				<p className={styles.accessHint}>{t("accessWindow", { start: format.dateTime(new Date(listing.startAt), { dateStyle: "medium" }), end: format.dateTime(new Date(listing.endAt), { dateStyle: "medium" }) })} · {listing.designatedPayor === "institution" ? library("institutionFunded") : listing.price ? formatListingPrice(listing.price, locale) : library("studentPaid")}</p>
				<AcquisitionLinks sectionId={sectionId} listingId={gameListingId} canCreateInvite={listing.canCreateInvite}/>
				<section className={styles.accessPreview}>
					<h3>{t("preview")}</h3>
					<p className={styles.accessHint}>{t("studentInstructions")}</p>
					<Requirements rule={rule} detailed/>
				</section>
			</Modal>}
			{listing ? <>
				<div className={portal.tabs} role="group" aria-label={t("views")}>
					<button type="button" aria-pressed={tab === "students"} onClick={() => setTab("students")}>
						<Users aria-hidden="true"/>{t("students")} ({format.number(listing.studentCount)})
					</button>
					<button type="button" aria-pressed={tab === "classProgress"} onClick={() => setTab("classProgress")}>
						<ChartColumn aria-hidden="true"/>{t("classProgress")}
					</button>
				</div>
				{error && <p role="alert">{fulfilledTimeStamp ? library("refreshFailed", { date: format.dateTime(new Date(fulfilledTimeStamp), { timeStyle: "short" }) }) : t("sectionLoadFailed")} <button type="button" onClick={() => void refetch()}>{t("tryAgain")}</button></p>}
				{tab === "classProgress" ? <ClassProgress sectionId={sectionId} listingId={gameListingId}/> :
					<section className={portal.panel} aria-label={t("students")} aria-busy={busy}>
						{busy && <span className={styles.srOnly} role="status">{catalog("updatingResults")}</span>}
						{listing.studentCount > 1 || studentList.length > 1 || listing.totalStudentCount > 1 || studentQuery || search || progressFilter !== "all" ? (
							<div className={styles.rosterFilters}>
								<label className={styles.search}>
									<Search size={17} aria-hidden="true"/>
									<input aria-label={t("searchStudents")} maxLength={200} onChange={(event) => setStudentQuery(event.target.value)} placeholder={t("searchStudentsPlaceholder")} type="search" value={studentQuery}/>
								</label>
								<select aria-label={t("filterProgress")} onChange={(event) => { setProgressFilter(event.target.value); setPage({ offset: 0, search }); }} value={progressFilter}>
									<option value="all">{t("allProgress")}</option>
									<option value="unknown">{t("progressUnknown")}</option>
									<option value="incompatible">{t("progressIncompatible")}</option>
									<option value="unreported">{t("noReport")}</option>
									<option value="incomplete">{t("progressBelowFull")}</option>
									<option value="complete">{t("progressFull")}</option>
								</select>
								<MobileSort {...sort} columnList={columnList}/>
								{currentData && listing.totalStudentCount != null && (progressFilter !== "all" || search) && studentList.length > 0 &&
									<span className={styles.count}>{t("range", { from: offset + 1, to: offset + studentList.length, total: listing.totalStudentCount })}</span>}
							</div>
						) : null}
						{studentList.length ? (
							<div className={styles.tableWrap}>
								<table className={`${portal.table} ${styles.studentTable}`}>
									<thead>
										<tr>
											{columnList.map(({ column, label }) => <SortHeader key={column} {...sort} column={column} label={label} defaultAscending={column === "student"}/>)}
											<th scope="col">{t("result")}</th>
											<th scope="col" aria-label={t("details")}/>
										</tr>
									</thead>
									<tbody>
										{studentList.map((student) => {
											const fullName = [student.firstName, student.lastName].filter(Boolean).join(" ");
											const studentName = fullName || t("student");
											const progress = student.progress?.summary?.completionPercent ?? (student.progress?.summary?.completed ? 100 : undefined);
											const grade = student.gradeResult;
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
														) : <span className={styles.progressUnavailable}>{t(student.progress ? "progressUnavailable" : "noReport")}</span>}
													</td>
													<td data-label={t("lastReport")}>{student.progress ? format.dateTime(new Date(student.progress.updatedAt), { dateStyle: "medium", timeStyle: "short" }) : t("noReport")}</td>
													<td data-label={t("result")}>
														<GradeSummary grade={grade} state={student.gradeCalculationState} hasReport={!!student.progress}
															assigned={!!config} credit={isCompletionCredit(config)}/>
													</td>
													<td><StudentDetailsDialog sectionId={section.id} listing={listing} student={student} studentName={studentName}/></td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
						) : (
							currentData && !busy && <p className={styles.emptyInline}>{search || progressFilter !== "all" ? t("noMatchingStudents") : t("noStudents")}</p>
						)}
						<PortalPagination pageSize={50} offset={offset} total={listing.totalStudentCount ?? listing.studentCount}
							onChange={(offset) => setPage({ offset, search })} busy={busy || !currentData}/>
					</section>}
				<InstructorGameResources listingId={gameListingId}/>
			</> : <div className={styles.emptyState}><p>{t("gameUnavailableDescription")}</p></div>}
		</main>
	);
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
