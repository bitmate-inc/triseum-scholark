"use client";

import {
	Alert,
	AlertDescription,
	AlertTitle
} from "@repo/ui/alert";
import { Button } from "@repo/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@repo/ui/card";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel
} from "@repo/ui/field";
import { Input } from "@repo/ui/input";
import {
	AlertCircle,
	CheckCircle2,
	LoaderCircle
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
	type FormEvent,
	type ReactNode,
	useEffect,
	useRef,
	useState
} from "react";

import styles from "../../../../asset/style/account.module.css";
import {
	getPathname,
	Link,
	useRouter
} from "../../../../i18n/navigation";
import {
	useAuthConfirmEmailMutation,
	useAuthGetSessionQuery,
	useAuthLoginMutation,
	useAuthLogoutMutation,
	useAuthRegisterMutation,
	useAuthRequestPasswordResetMutation,
	useAuthResendVerificationMutation,
	useAuthResetPasswordMutation,
	useInstructorInvitationAcceptMutation,
	useInstructorInvitationGetDetailsQuery,
	useSectionGameListingGetSectionGameListingByIdQuery,
	useSectionGetSectionBySlugQuery,
	useUserChangePasswordMutation,
	useUserGetOwnUserQuery,
	useUserUpdateProfileMutation,
} from "../../../api/client/api/generated-api";
import { getLoginDestination } from "../../../layout/client/lib/portal-preference";
import { getSafeSectionReturnPath } from "../../shared/section-return-path";
import { getApiErrorMessage } from "../lib/api-error";

function ClassContext({ backTo }: { backTo: string }) {
	const listingId = backTo.match(/^\/section\/listing\/([^/]+)\/acquire/)?.[1];
	const slug = backTo.match(/^\/section\/([^/]+)$/)?.[1];
	const listing = useSectionGameListingGetSectionGameListingByIdQuery({ id: listingId ?? "" }, { skip: !listingId }).currentData?.sectionGameListing;
	const section = useSectionGetSectionBySlugQuery({ slug: slug ?? "" }, { skip: !slug }).currentData?.section ?? listing?.section;
	if (!section) return null;
	return <div className={styles.classContext}>
		<strong>{listing?.game.title ?? section.name}</strong>
		<p>{[section.institution.name, listing && section.name].filter(Boolean).join(" · ")}</p>
	</div>;
}

function FormCard({ backTo, children, description, footer, title }: {
	backTo?: string;
	children: ReactNode;
	description: string;
	footer?: ReactNode;
	title: string;
}) {
	return (
		<Card className={styles.formCard}>
			<CardHeader>
				<CardTitle className={styles.formTitle}>{title}</CardTitle>
				<CardDescription>{description}</CardDescription>
			</CardHeader>
			<CardContent>{backTo && <ClassContext backTo={backTo}/>}{children}</CardContent>
			{footer ? <CardFooter className={styles.formFooter}>{footer}</CardFooter> : null}
		</Card>
	);
}

function Feedback({ error, success }: { error?: unknown; success?: string }) {
	const t = useTranslations("auth");

	if (error) {
		return (
			<Alert variant="destructive">
				<AlertCircle/>
				<AlertTitle>{t("unableToContinue")}</AlertTitle>
				<AlertDescription>{getApiErrorMessage(error, { generic: t("genericApiError"), request: t("requestApiError") })}</AlertDescription>
			</Alert>
		);
	}

	if (success) {
		return (
			<Alert>
				<CheckCircle2/>
				<AlertTitle>{t("done")}</AlertTitle>
				<AlertDescription>{success}</AlertDescription>
			</Alert>
		);
	}

	return null;
}

function SubmitButton({ children, pending }: { children: ReactNode; pending: boolean }) {
	return (
		<Button disabled={pending} type="submit">
			{pending ? <LoaderCircle className="animate-spin" data-icon="inline-start"/> : null}
			{children}
		</Button>
	);
}

function isUnauthorized(error: unknown): boolean {
	return typeof error === "object" && error !== null && "status" in error && error.status === 401;
}

export function LoginForm({ backTo }: { backTo?: string }) {
	const locale = useLocale();
	const t = useTranslations("auth");
	const [login, result] = useAuthLoginMutation();
	const sectionBackTo = getSafeSectionReturnPath(backTo);
	const returnQuery = sectionBackTo ? `?backTo=${encodeURIComponent(sectionBackTo)}` : "";

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (result.isLoading) return;
		const data = new FormData(event.currentTarget);
		const response = await login({
			loginRequestDto: {
				email: String(data.get("email")),
				password: String(data.get("password")),
			} 
		});
		if ("data" in response && response.data) {
			window.location.assign(getPathname({ locale, href: getLoginDestination(response.data, backTo) }));
		}
	}

	return (
		<FormCard
			backTo={sectionBackTo}
			title={t("signInTitle")}
			description={t("signInDescription")}
			footer={<><Link href={`/auth/register${returnQuery}`}>{t("joinClass")}</Link><Link href={`/auth/forgot-password${returnQuery}`}>{t("forgotPassword")}</Link></>}
		>
			<form onSubmit={submit}>
				<FieldGroup>
					<Feedback error={result.error}/>
					<Field>
						<FieldLabel htmlFor="email">{t("email")}</FieldLabel>
						<Input autoComplete="email" id="email" name="email" required type="email"/>
					</Field>
					<Field>
						<FieldLabel htmlFor="password">{t("password")}</FieldLabel>
						<Input autoComplete="current-password" id="password" minLength={8} name="password" required type="password"/>
					</Field>
					<SubmitButton pending={result.isLoading}>{t("signIn")}</SubmitButton>
				</FieldGroup>
			</form>
		</FormCard>
	);
}

export function RegisterForm({ backTo }: { backTo?: string }) {
	const locale = useLocale();
	const t = useTranslations("auth");
	const [register, result] = useAuthRegisterMutation();
	const [formError, setFormError] = useState<string>();
	const signInHref = backTo ? `/auth/login?backTo=${encodeURIComponent(backTo)}` : "/auth/login";

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setFormError(undefined);
		const data = new FormData(event.currentTarget);
		const password = String(data.get("password"));

		if (password !== String(data.get("confirmPassword"))) {
			setFormError(t("passwordMismatch"));
			return;
		}

		await register({
			registerRequestDto: {
				backTo,
				email: String(data.get("email")),
				firstName: String(data.get("firstName")),
				lastName: String(data.get("lastName")),
				locale: locale === "es" ? "es" : "en",
				password,
			} 
		});
	}

	return (
		<FormCard backTo={backTo} title={t("registerTitle")} description={t("registerDescription")} footer={<Link href={signInHref}>{t("alreadyHaveAccount")}</Link>}>
			{result.isSuccess ? (
				<><Feedback success={t("registrationSuccess")}/><Link className={styles.textLink} href={backTo ? `/auth/verify-email?backTo=${encodeURIComponent(backTo)}` : "/auth/verify-email"}>{t("resendConfirmationTitle")}</Link></>
			) : (
				<form onSubmit={submit}>
					<FieldGroup>
						<Feedback error={result.error}/>
						{formError ? <FieldError>{formError}</FieldError> : null}
						<Field><FieldLabel htmlFor="firstName">{t("firstName")}</FieldLabel><Input autoComplete="given-name" id="firstName" name="firstName" required/></Field>
						<Field><FieldLabel htmlFor="lastName">{t("lastName")}</FieldLabel><Input autoComplete="family-name" id="lastName" name="lastName" required/></Field>
						<Field><FieldLabel htmlFor="email">{t("email")}</FieldLabel><Input autoComplete="email" id="email" name="email" required type="email"/></Field>
						<Field><FieldLabel htmlFor="password">{t("password")}</FieldLabel><Input autoComplete="new-password" id="password" minLength={8} name="password" required type="password"/><FieldDescription>{t("passwordHint")}</FieldDescription></Field>
						<Field><FieldLabel htmlFor="confirmPassword">{t("confirmPassword")}</FieldLabel><Input autoComplete="new-password" id="confirmPassword" minLength={8} name="confirmPassword" required type="password"/></Field>
						<SubmitButton pending={result.isLoading}>{t("createAccount")}</SubmitButton>
					</FieldGroup>
				</form>
			)}
		</FormCard>
	);
}

export function VerifyEmailForm({ backTo }: { backTo?: string }) {
	const locale = useLocale();
	const t = useTranslations("auth");
	const [resend, result] = useAuthResendVerificationMutation();

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		await resend({ emailRequestDto: { email: String(data.get("email")), backTo, locale: locale === "es" ? "es" : "en" } });
	}

	return (
		<FormCard backTo={backTo} title={t("resendConfirmationTitle")} description={t("resendConfirmationDescription")} footer={<Link href={backTo ? `/auth/login?backTo=${encodeURIComponent(backTo)}` : "/auth/login"}>{t("backToSignIn")}</Link>}>
			<form onSubmit={submit}>
				<FieldGroup>
					<Feedback error={result.error} success={result.data?.message}/>
					<Field><FieldLabel htmlFor="email">{t("email")}</FieldLabel><Input autoComplete="email" id="email" name="email" required type="email"/></Field>
					<SubmitButton pending={result.isLoading}>{t("sendConfirmation")}</SubmitButton>
				</FieldGroup>
			</form>
		</FormCard>
	);
}

export function ConfirmEmail({ backTo, token }: { backTo?: string; token?: string }) {
	const locale = useLocale();
	const t = useTranslations("auth");
	const [confirm, result] = useAuthConfirmEmailMutation();
	const started = useRef(false);
	const signInHref = backTo ? `/auth/login?backTo=${encodeURIComponent(backTo)}` : "/auth/login";
	const sectionBackTo = getSafeSectionReturnPath(backTo);

	useEffect(() => {
		if (!token || started.current) return;
		started.current = true;
		void confirm({ tokenRequestDto: { token } });
	}, [confirm, token]);

	useEffect(() => {
		if (!result.data) return;
		const destination = getLoginDestination(result.data, sectionBackTo);
		window.location.assign(getPathname({ locale, href: destination }));
	}, [sectionBackTo, locale, result.data]);

	return (
		<FormCard backTo={backTo} title={t("confirmEmailTitle")} description={t("confirmEmailDescription")} footer={result.data ? undefined : <Link href={signInHref}>{t("continueToSignIn")}</Link>}>
			{!token ? <Feedback error={{ status: 400, data: { message: t("missingConfirmationToken") } }}/> : null}
			{result.isLoading || (!result.isSuccess && !result.error && token) ? <p>{t("confirmingEmail")}</p> : null}
			<Feedback error={result.error} success={result.data ? t("emailConfirmationComplete") : undefined}/>
		</FormCard>
	);
}

export function InstructorInvitationAcceptance({ token }: { token?: string }) {
	const t = useTranslations("instructorInvitation");
	const authT = useTranslations("auth");
	const router = useRouter();
	const session = useAuthGetSessionQuery();
	const invitation = useInstructorInvitationGetDetailsQuery({ token: token ?? "" }, { skip: !token });
	const [accept, acceptResult] = useInstructorInvitationAcceptMutation();
	const [login] = useAuthLoginMutation();
	const [logout] = useAuthLogoutMutation();
	const [formError, setFormError] = useState<string>();
	const [successMessage, setSuccessMessage] = useState<string>();
	const signInHref = `/auth/login?backTo=${encodeURIComponent("/instructor")}`;

	async function acceptInvitation(input: { firstName?: string; lastName?: string; password?: string } = {}) {
		if (!token) return;
		setFormError(undefined);
		setSuccessMessage(undefined);

		try {
			const result = await accept({
				acceptInstructorInvitationRequestDto: { ...input, token },
			}).unwrap();

			if (result.accountCreated && input.password) {
				const loginResult = await login({
					loginRequestDto: { email: result.email, password: input.password },
				});
				if ("data" in loginResult) {
					await session.refetch();
					router.replace("/instructor");
					return;
				}
			}

			if (session.data?.email.trim().toLowerCase() === result.email.toLowerCase()) {
				await session.refetch();
				router.replace("/instructor");
				return;
			}

			if (session.data) {
				await logout().unwrap();
				await session.refetch();
			}

			setSuccessMessage(t("accepted"));
		} catch (error) {
			setFormError(getApiErrorMessage(error, { generic: authT("genericApiError"), request: authT("requestApiError") }));
		}
	}

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		const password = String(data.get("password"));
		if (password !== String(data.get("confirmPassword"))) {
			setFormError(authT("passwordMismatch"));
			return;
		}

		void acceptInvitation({
			firstName: String(data.get("firstName")),
			lastName: String(data.get("lastName")),
			password,
		});
	}

	if (!token) {
		return <FormCard title={t("title")} description={t("description")}><Feedback error={{ status: 400, data: { message: t("missingToken") } }}/></FormCard>;
	}

	if (invitation.isLoading) {
		return <FormCard title={t("title")} description={t("description")}><p>{t("checking")}</p></FormCard>;
	}

	if (invitation.error || !invitation.data) {
		return <FormCard title={t("invalidTitle")} description={t("invalidDescription")}><Feedback error={invitation.error}/></FormCard>;
	}

	if (successMessage) {
		return <FormCard title={t("title")} description={t("description")} footer={<Link href={signInHref}>{t("signIn")}</Link>}><Feedback success={successMessage}/></FormCard>;
	}

	return (
		<FormCard title={t("title")} description={t("description")} footer={<Link href={signInHref}>{t("signIn")}</Link>}>
			<FieldGroup>
				<p>{t("invitedAs", { instructorName: invitation.data.instructorName })}</p>
				<p className={styles.profileMeta}>{invitation.data.email}</p>
				{formError ? <FieldError>{formError}</FieldError> : null}
				{invitation.data.accountExists ? (
					<>
						<p>{t("existingAccountPrompt")}</p>
						<Button disabled={acceptResult.isLoading || session.isLoading} onClick={() => void acceptInvitation()} type="button">
							{acceptResult.isLoading ? <LoaderCircle className="animate-spin" data-icon="inline-start"/> : null}
							{t("acceptInvitation")}
						</Button>
					</>
				) : (
					<form onSubmit={submit}>
						<FieldGroup>
							<Field><FieldLabel htmlFor="firstName">{authT("firstName")}</FieldLabel><Input autoComplete="given-name" id="firstName" name="firstName" required/></Field>
							<Field><FieldLabel htmlFor="lastName">{authT("lastName")}</FieldLabel><Input autoComplete="family-name" id="lastName" name="lastName" required/></Field>
							<Field><FieldLabel htmlFor="password">{authT("password")}</FieldLabel><Input autoComplete="new-password" id="password" minLength={8} name="password" required type="password"/><FieldDescription>{authT("passwordHint")}</FieldDescription></Field>
							<Field><FieldLabel htmlFor="confirmPassword">{authT("confirmPassword")}</FieldLabel><Input autoComplete="new-password" id="confirmPassword" minLength={8} name="confirmPassword" required type="password"/></Field>
							<SubmitButton pending={acceptResult.isLoading}>{t("createAccountAndAccept")}</SubmitButton>
						</FieldGroup>
					</form>
				)}
			</FieldGroup>
		</FormCard>
	);
}

export function ForgotPasswordForm({ backTo }: { backTo?: string }) {
	const locale = useLocale();
	const t = useTranslations("auth");
	const [requestReset, result] = useAuthRequestPasswordResetMutation();

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		await requestReset({ emailRequestDto: { email: String(data.get("email")), backTo, locale: locale === "es" ? "es" : "en" } });
	}

	return (
		<FormCard backTo={backTo} title={t("forgotPasswordTitle")} description={t("forgotPasswordDescription")} footer={<Link href={backTo ? `/auth/login?backTo=${encodeURIComponent(backTo)}` : "/auth/login"}>{t("backToSignIn")}</Link>}>
			<form onSubmit={submit}>
				<FieldGroup>
					<Feedback error={result.error} success={result.data?.message}/>
					<Field><FieldLabel htmlFor="email">{t("email")}</FieldLabel><Input autoComplete="email" id="email" name="email" required type="email"/></Field>
					<SubmitButton pending={result.isLoading}>{t("sendResetLink")}</SubmitButton>
				</FieldGroup>
			</form>
		</FormCard>
	);
}

export function ResetPasswordForm({ token, backTo }: { token?: string; backTo?: string }) {
	const t = useTranslations("auth");
	const [resetPassword, result] = useAuthResetPasswordMutation();
	const [formError, setFormError] = useState<string>();

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setFormError(undefined);
		const data = new FormData(event.currentTarget);
		const password = String(data.get("password"));
		if (password !== String(data.get("confirmPassword"))) {
			setFormError(t("passwordMismatch"));
			return;
		}
		await resetPassword({ resetPasswordRequestDto: { password, token: token! } });
	}

	return (
		<FormCard backTo={backTo} title={t("choosePasswordTitle")} description={t("choosePasswordDescription")} footer={<Link href={backTo ? `/auth/login?backTo=${encodeURIComponent(backTo)}` : "/auth/login"}>{t("backToSignIn")}</Link>}>
			{result.isSuccess ? <Feedback success={t("passwordUpdated")}/> : (
				<form onSubmit={submit}>
					<FieldGroup>
						{!token ? <FieldError>{t("missingResetToken")}</FieldError> : null}
						<Feedback error={result.error}/>
						{formError ? <FieldError>{formError}</FieldError> : null}
						<Field><FieldLabel htmlFor="password">{t("newPassword")}</FieldLabel><Input autoComplete="new-password" id="password" minLength={8} name="password" required type="password"/></Field>
						<Field><FieldLabel htmlFor="confirmPassword">{t("confirmPassword")}</FieldLabel><Input autoComplete="new-password" id="confirmPassword" minLength={8} name="confirmPassword" required type="password"/></Field>
						<SubmitButton pending={result.isLoading || !token}>{t("updatePassword")}</SubmitButton>
					</FieldGroup>
				</form>
			)}
		</FormCard>
	);
}

export function ProfileForm() {
	const t = useTranslations("auth");
	const router = useRouter();
	const user = useUserGetOwnUserQuery();
	const [updateProfile, update] = useUserUpdateProfileMutation();

	useEffect(() => {
		if (isUnauthorized(user.error)) router.replace("/auth/login");
	}, [router, user.error]);

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		await updateProfile({
			updateProfileRequestDto: {
				firstName: String(data.get("firstName")),
				lastName: String(data.get("lastName")),
			} 
		});
	}

	return (
		<FormCard title={t("profileTitle")} description={t("profileDescription")} footer={<Link href="/profile/password">{t("changePassword")}</Link>}>
			{user.isLoading ? <p>{t("loadingProfile")}</p> : null}
			{user.data ? (
				<form onSubmit={submit}>
					<FieldGroup>
						<Feedback error={update.error} success={update.isSuccess ? t("profileUpdated") : undefined}/>
						<p className={styles.profileMeta}>{user.data.email}</p>
						<Field><FieldLabel htmlFor="firstName">{t("firstName")}</FieldLabel><Input defaultValue={user.data.firstName ?? ""} id="firstName" name="firstName" required/></Field>
						<Field><FieldLabel htmlFor="lastName">{t("lastName")}</FieldLabel><Input defaultValue={user.data.lastName ?? ""} id="lastName" name="lastName" required/></Field>
						<SubmitButton pending={update.isLoading}>{t("saveProfile")}</SubmitButton>
					</FieldGroup>
				</form>
			) : null}
		</FormCard>
	);
}

export function ChangePasswordForm() {
	const t = useTranslations("auth");
	const router = useRouter();
	const user = useUserGetOwnUserQuery();
	const [changePassword, result] = useUserChangePasswordMutation();
	const [formError, setFormError] = useState<string>();

	useEffect(() => {
		if (isUnauthorized(user.error)) router.replace("/auth/login");
	}, [router, user.error]);

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setFormError(undefined);
		const data = new FormData(event.currentTarget);
		const password = String(data.get("password"));
		if (password !== String(data.get("confirmPassword"))) {
			setFormError(t("passwordMismatch"));
			return;
		}
		await changePassword({
			changePasswordRequestDto: {
				currentPassword: String(data.get("currentPassword")),
				password,
			} 
		});
	}

	return (
		<FormCard title={t("changePasswordTitle")} description={t("changePasswordDescription")} footer={<Link href="/profile">{t("backToProfile")}</Link>}>
			{user.data ? (
				<form onSubmit={submit}>
					<FieldGroup>
						<Feedback error={result.error} success={result.data?.message}/>
						{formError ? <FieldError>{formError}</FieldError> : null}
						<Field><FieldLabel htmlFor="currentPassword">{t("currentPassword")}</FieldLabel><Input autoComplete="current-password" id="currentPassword" name="currentPassword" required type="password"/></Field>
						<Field><FieldLabel htmlFor="password">{t("newPassword")}</FieldLabel><Input autoComplete="new-password" id="password" minLength={8} name="password" required type="password"/></Field>
						<Field><FieldLabel htmlFor="confirmPassword">{t("confirmNewPassword")}</FieldLabel><Input autoComplete="new-password" id="confirmPassword" minLength={8} name="confirmPassword" required type="password"/></Field>
						<SubmitButton pending={result.isLoading}>{t("updatePassword")}</SubmitButton>
					</FieldGroup>
				</form>
			) : <p>{t("loadingAccount")}</p>}
		</FormCard>
	);
}