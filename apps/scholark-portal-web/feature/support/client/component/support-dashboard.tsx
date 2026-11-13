"use client";

import { Button, buttonVariants } from "@repo/ui/button";
import {
	ArrowRight,
	ChevronLeft,
	ChevronRight,
	LifeBuoy,
	LoaderCircle,
	MessageSquare,
	Plus,
	Send,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
	type FormEvent,
	useEffect,
	useState,
} from "react";

import styles from "../../../../asset/style/support.module.css";
import { Link } from "../../../../i18n/navigation";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";
import { API_BASE_URL } from "../../../api/shared/config/api.config";
import type { Course, Institution } from "../../../catalog/shared/model/education";
import {
	type CreateSupportTicketInput,
	type SupportTicketCategory,
	useAddUserSupportTicketMessageMutation,
	useCreateUserSupportTicketMutation,
	useGetUserSupportTicketListQuery,
	useGetUserSupportTicketQuery,
} from "../api/support-api";

type SupportContext = {
	category?: SupportTicketCategory;
	courseId?: string;
	courseName?: string;
	gameTitle?: string;
	gameVersion?: string;
	gameVersionId?: string;
	institutionId?: string;
	institutionName?: string;
};

const TICKET_PAGE_SIZE = 20;

function getSupportPath(context: SupportContext): string {
	const searchParams = new URLSearchParams();
	for (const [key, value] of Object.entries(context)) {
		if (value) searchParams.set(key, value);
	}
	const query = searchParams.toString();
	return query ? `/support?${query}` : "/support";
}

function getList<T>(response: unknown, key: string): T[] {
	if (typeof response !== "object" || response === null) return [];
	const value = (response as Record<string, unknown>)[key];
	return Array.isArray(value) ? value as T[] : [];
}

function formatDate(value: string, locale: string): string {
	return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function SupportDashboard({ initialContext }: { initialContext: SupportContext }) {
	const locale = useLocale();
	const t = useTranslations("support");
	const session = useAuthGetSessionQuery();
	const [ticketOffset, setTicketOffset] = useState(0);
	const ticketListQuery = useGetUserSupportTicketListQuery(
		{ limit: TICKET_PAGE_SIZE, offset: ticketOffset },
		{ skip: !session.data },
	);
	const [createTicket, createResult] = useCreateUserSupportTicketMutation();
	const [addMessage, addMessageResult] = useAddUserSupportTicketMessageMutation();
	const [selectedTicketId, setSelectedTicketId] = useState<string>();
	const [isComposing, setIsComposing] = useState(true);
	const [category, setCategory] = useState<SupportTicketCategory>(initialContext.category ?? "general");
	const [institutionId, setInstitutionId] = useState(initialContext.institutionId ?? "");
	const [courseId, setCourseId] = useState(initialContext.courseId ?? "");
	const [institutionList, setInstitutionList] = useState<Institution[]>([]);
	const [courseList, setCourseList] = useState<Course[]>([]);
	const [isLoadingInstitutions, setLoadingInstitutions] = useState(false);
	const [isLoadingCourses, setLoadingCourses] = useState(false);
	const [catalogError, setCatalogError] = useState(false);
	const [replyBody, setReplyBody] = useState("");
	const ticketDetailQuery = useGetUserSupportTicketQuery(selectedTicketId ?? "", { skip: !selectedTicketId });
	const needsCatalogContext = category === "unlisted_classroom" || category === "unlisted_game";
	const signInBackTo = getSupportPath(initialContext);

	useEffect(() => {
		if (!needsCatalogContext) return;
		const controller = new AbortController();
		setLoadingInstitutions(true);
		setCatalogError(false);
		void fetch(`${API_BASE_URL}/api/v1/catalog/institution?limit=100`, {
			credentials: "include",
			signal: controller.signal,
		})
			.then(async (response) => {
				if (!response.ok) throw new Error("Institution request failed");
				return response.json() as Promise<unknown>;
			})
			.then((response) => setInstitutionList(getList<Institution>(response, "institutionList")))
			.catch((error: unknown) => {
				if (!(error instanceof DOMException && error.name === "AbortError")) setCatalogError(true);
			})
			.finally(() => setLoadingInstitutions(false));

		return () => controller.abort();
	}, [needsCatalogContext]);

	useEffect(() => {
		if (!needsCatalogContext || !institutionId) {
			setCourseList([]);
			return;
		}
		const controller = new AbortController();
		setLoadingCourses(true);
		setCatalogError(false);
		const searchParams = new URLSearchParams({ institutionId, limit: "100" });
		void fetch(`${API_BASE_URL}/api/v1/catalog/course?${searchParams}`, {
			credentials: "include",
			signal: controller.signal,
		})
			.then(async (response) => {
				if (!response.ok) throw new Error("Course request failed");
				return response.json() as Promise<unknown>;
			})
			.then((response) => setCourseList(getList<Course>(response, "courseList")))
			.catch((error: unknown) => {
				if (!(error instanceof DOMException && error.name === "AbortError")) setCatalogError(true);
			})
			.finally(() => setLoadingCourses(false));

		return () => controller.abort();
	}, [institutionId, needsCatalogContext]);

	const ticketList = ticketListQuery.currentData?.itemList ?? [];
	const ticketTotal = ticketListQuery.currentData?.total ?? 0;
	const ticketDetail = ticketDetailQuery.data;

	function startNewRequest() {
		createResult.reset();
		addMessageResult.reset();
		setCategory(initialContext.category ?? "general");
		setInstitutionId(initialContext.institutionId ?? "");
		setCourseId(initialContext.courseId ?? "");
		setTicketOffset(0);
		setSelectedTicketId(undefined);
		setIsComposing(true);
	}

	async function submitRequest(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const formData = new FormData(event.currentTarget);
		const readText = (key: string) => String(formData.get(key) ?? "").trim();
		const input: CreateSupportTicketInput = {
			category,
			message: readText("message"),
		};
		if (category === "general" || category === "game_technical_support") {
			input.subject = readText("subject");
		}
		if (category === "game_technical_support" && initialContext.gameVersionId) {
			input.gameVersionId = initialContext.gameVersionId;
		}
		if (category === "unlisted_institution") {
			input.requestedInstitutionName = readText("requestedInstitutionName");
			input.requestedCourseName = readText("requestedCourseName");
			input.instructorName = readText("instructorName");
		}
		if (category === "unlisted_classroom" || category === "unlisted_game") {
			input.institutionId = institutionId;
			input.courseId = courseId;
		}
		if (category === "unlisted_classroom") {
			input.requestedClassroomName = readText("requestedClassroomName");
		}
		if (category === "unlisted_game") {
			input.requestedGameTitle = readText("requestedGameTitle");
		}

		try {
			const createdTicket = await createTicket(input).unwrap();
			setTicketOffset(0);
			setSelectedTicketId(createdTicket.id);
			setIsComposing(false);
		} catch {
			return;
		}
	}

	async function submitReply(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!selectedTicketId || !replyBody.trim()) return;
		try {
			await addMessage({ body: replyBody.trim(), ticketId: selectedTicketId }).unwrap();
			setReplyBody("");
		} catch {
			return;
		}
	}

	return (
		<main className={styles.page}>
			<header className={styles.pageHeader}>
				<div>
					<p className={styles.kicker}>{t("kicker")}</p>
					<h1>{t("title")}</h1>
					<p>{t("description")}</p>
				</div>
				<LifeBuoy aria-hidden="true" className={styles.headerIcon}/>
			</header>
			{session.isLoading ? (
				<p className={styles.loading}><LoaderCircle aria-hidden="true" className="animate-spin"/>{t("loading")}</p>
			) : !session.data ? (
				<section className={styles.signInPrompt}>
					<p>{t("signInRequired")}</p>
					<Link className={buttonVariants()} href={`/auth/login?backTo=${encodeURIComponent(signInBackTo)}`}>{t("signIn")}<ArrowRight data-icon="inline-end"/></Link>
				</section>
			) : (
				<div className={styles.workspace}>
					<aside className={styles.ticketSidebar} aria-label={t("yourTickets")}>
						<div className={styles.sidebarHeading}>
							<h2>{t("yourTickets")}</h2>
							<Button onClick={startNewRequest} size="sm" type="button" variant="outline"><Plus aria-hidden="true"/>{t("newRequest")}</Button>
						</div>
						{ticketListQuery.isFetching ? <p className={styles.muted}>{t("loading")}</p> : null}
						{ticketListQuery.isError ? <p className={styles.error} role="alert">{t("loadFailed")}</p> : null}
						{!ticketListQuery.isFetching && !ticketListQuery.isError && ticketList.length === 0 ? (
							<p className={styles.muted}>{t("noTicketsDescription")}</p>
						) : null}
						<ul className={styles.ticketList}>
							{ticketList.map((ticket) => (
								<li key={ticket.id}>
									<button
										aria-current={selectedTicketId === ticket.id && !isComposing ? "page" : undefined}
										className={styles.ticketButton}
										onClick={() => {
											createResult.reset();
											addMessageResult.reset();
											setSelectedTicketId(ticket.id);
											setIsComposing(false);
										}}
										type="button"
									>
										<span className={styles.ticketMeta}>
											<span>{t(`category.${ticket.category}`)}</span>
											<span className={`${styles.status} ${styles[`status_${ticket.status}`]}`}>{t(`status.${ticket.status}`)}</span>
										</span>
										<strong>{ticket.subject}</strong>
										<time dateTime={ticket.lastActivityAt}>{formatDate(ticket.lastActivityAt, locale)}</time>
									</button>
								</li>
							))}
						</ul>
						{ticketTotal > TICKET_PAGE_SIZE ? (
							<div className={styles.ticketPagination}>
								<span>{t("requestRange", {
									first: ticketOffset + 1,
									last: Math.min(ticketOffset + ticketList.length, ticketTotal),
									total: ticketTotal,
								})}</span>
								<div>
									<Button
										aria-label={t("previousRequests")}
										disabled={ticketOffset === 0 || ticketListQuery.isFetching}
										onClick={() => setTicketOffset(Math.max(0, ticketOffset - TICKET_PAGE_SIZE))}
										size="icon"
										variant="outline"
									>
										<ChevronLeft aria-hidden="true" size={16}/>
									</Button>
									<Button
										aria-label={t("nextRequests")}
										disabled={ticketOffset + TICKET_PAGE_SIZE >= ticketTotal || ticketListQuery.isFetching}
										onClick={() => setTicketOffset(ticketOffset + TICKET_PAGE_SIZE)}
										size="icon"
										variant="outline"
									>
										<ChevronRight aria-hidden="true" size={16}/>
									</Button>
								</div>
							</div>
						) : null}
					</aside>
					<section className={styles.content} aria-live="polite">
						{isComposing ? (
							<form className={styles.requestForm} onSubmit={submitRequest}>
								<div className={styles.sectionHeading}>
									<div><p className={styles.kicker}>{t("newRequest")}</p><h2>{t("title")}</h2></div>
								</div>
								{createResult.isSuccess ? <p className={styles.success} role="status">{t("submissionSuccess")}</p> : null}
								{createResult.isError ? <p className={styles.error} role="alert">{t("submissionError")}</p> : null}
								{catalogError ? <p className={styles.error} role="alert">{t("catalogLoadFailed")}</p> : null}
								<div className={styles.formFields}>
									<label className={styles.field}>
										<span>{t("categoryLabel")}</span>
										<select onChange={(event) => setCategory(event.target.value as SupportTicketCategory)} value={category}>
											{(["general", "game_technical_support", "unlisted_institution", "unlisted_classroom", "unlisted_game"] as SupportTicketCategory[]).map((value) => (
												<option key={value} value={value}>{t(`category.${value}`)}</option>
											))}
										</select>
									</label>
									{category === "general" || category === "game_technical_support" ? (
										<label className={styles.field}>
											<span>{t("subject")}</span>
											<input autoComplete="off" defaultValue={category === "game_technical_support" ? initialContext.gameTitle : undefined} maxLength={150} name="subject" required/>
										</label>
									) : null}
									{category === "game_technical_support" && initialContext.gameTitle ? (
										<p className={styles.contextNote}>{t("gameContext", { game: initialContext.gameTitle, version: initialContext.gameVersion ?? "none" })}</p>
									) : null}
									{category === "unlisted_institution" ? (
										<>
											<label className={styles.field}><span>{t("institutionName")}</span><input maxLength={200} name="requestedInstitutionName" required/></label>
											<label className={styles.field}><span>{t("courseName")}</span><input maxLength={200} name="requestedCourseName" required/></label>
											<label className={styles.field}><span>{t("instructorName")}</span><input maxLength={200} name="instructorName" required/></label>
										</>
									) : null}
									{needsCatalogContext ? (
										<>
											<label className={styles.field}>
												<span>{t("institution")}</span>
												<select disabled={isLoadingInstitutions || institutionList.length === 0} onChange={(event) => {
													setInstitutionId(event.target.value);
													setCourseId("");
												}} required value={institutionId}>
													<option value="">{isLoadingInstitutions ? t("loading") : t("selectInstitution")}</option>
													{institutionList.map((institution) => <option key={institution.id} value={institution.id}>{institution.name}</option>)}
												</select>
											</label>
											<label className={styles.field}>
												<span>{t("course")}</span>
												<select disabled={!institutionId || isLoadingCourses || courseList.length === 0} onChange={(event) => setCourseId(event.target.value)} required value={courseId}>
													<option value="">{isLoadingCourses ? t("loading") : t("selectCourse")}</option>
													{courseList.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
												</select>
											</label>
											{!isLoadingCourses && institutionId && courseList.length === 0 ? <p className={styles.contextNote}>{t("noCourses")}</p> : null}
											{category === "unlisted_classroom" ? (
												<label className={styles.field}><span>{t("classroomName")}</span><input maxLength={200} name="requestedClassroomName" required/></label>
											) : (
												<label className={styles.field}><span>{t("gameTitle")}</span><input maxLength={200} name="requestedGameTitle" required/></label>
											)}
										</>
									) : null}
									<label className={`${styles.field} ${styles.messageField}`}>
										<span>{t("message")}</span>
										<textarea maxLength={5000} minLength={1} name="message" required rows={5}/>
									</label>
								</div>
								<div className={styles.formActions}>
									<Button disabled={createResult.isLoading || (needsCatalogContext && (!institutionId || !courseId || catalogError))} type="submit">
										{createResult.isLoading ? <LoaderCircle aria-hidden="true" className="animate-spin" data-icon="inline-start"/> : <Send aria-hidden="true" data-icon="inline-start"/>}
										{createResult.isLoading ? t("submitting") : t("submit")}
									</Button>
								</div>
							</form>
						) : selectedTicketId ? (
							<>
								{ticketDetailQuery.isLoading ? <p className={styles.loading}><LoaderCircle aria-hidden="true" className="animate-spin"/>{t("loading")}</p> : null}
								{ticketDetailQuery.isError ? <p className={styles.error} role="alert">{t("loadFailed")}</p> : null}
								{ticketDetail ? (
									<article className={styles.ticketDetail}>
										<header className={styles.detailHeader}>
											<div>
												<p className={styles.kicker}>{t(`category.${ticketDetail.category}`)}</p>
												<h2>{ticketDetail.subject}</h2>
											</div>
											<span className={`${styles.status} ${styles[`status_${ticketDetail.status}`]}`}>{t(`status.${ticketDetail.status}`)}</span>
										</header>
										<div className={styles.ticketContext}>
											{ticketDetail.institutionName ? <span>{ticketDetail.institutionName}</span> : null}
											{ticketDetail.courseName ? <span>{ticketDetail.courseName}</span> : null}
											{ticketDetail.gameTitle ? <span>{ticketDetail.gameTitle}</span> : null}
											{ticketDetail.requestedClassroomName ? <span>{ticketDetail.requestedClassroomName}</span> : null}
											{ticketDetail.instructorName ? <span>{ticketDetail.instructorName}</span> : null}
										</div>
										<section className={styles.conversation} aria-label={t("messageThread")}>
											<h3><MessageSquare aria-hidden="true"/>{t("messageThread")}</h3>
											{ticketDetail.messageList.map((message) => (
												<article className={styles.message} key={message.id}>
													<div><strong>{message.authorName}</strong><time dateTime={message.createdAt}>{formatDate(message.createdAt, locale)}</time></div>
													<p>{message.body}</p>
												</article>
											))}
										</section>
										<form className={styles.replyForm} onSubmit={submitReply}>
											<label className={styles.field}>
												<span>{t("reply")}</span>
												<textarea maxLength={5000} onChange={(event) => setReplyBody(event.target.value)} placeholder={t("replyPlaceholder")} required rows={3} value={replyBody}/>
											</label>
											{addMessageResult.isError ? <p className={styles.error} role="alert">{t("replyError")}</p> : null}
											<Button disabled={addMessageResult.isLoading || !replyBody.trim()} type="submit">
												{addMessageResult.isLoading ? <LoaderCircle aria-hidden="true" className="animate-spin" data-icon="inline-start"/> : <Send aria-hidden="true" data-icon="inline-start"/>}
												{addMessageResult.isLoading ? t("sendingReply") : t("sendReply")}
											</Button>
										</form>
									</article>
								) : null}
							</>
						) : (
							<div className={styles.emptyDetail}><MessageSquare aria-hidden="true"/><h2>{t("noTickets")}</h2><p>{t("noTicketsDescription")}</p></div>
						)}
					</section>
				</div>
			)}
		</main>
	);
}