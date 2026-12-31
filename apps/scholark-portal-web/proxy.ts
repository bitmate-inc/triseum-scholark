import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";

import { API_BASE_URL } from "./feature/api/shared/config/api.config";
import { getSafeSectionReturnPath, isSectionAcquisitionPath } from "./feature/auth/shared/section-return-path";
import { routing } from "./i18n/routing";

const intlMiddleware = createMiddleware(routing);
const apiOrigin = new URL(process.env.API_SERVER_BASE_URL ?? API_BASE_URL).origin;

type SessionResponse = { roles: string[] };

function getLocalePath(pathname: string): { localePrefix: string; pathname: string } {
	const firstSegment = pathname.split("/")[1];
	const locale = routing.locales.find((supportedLocale) => supportedLocale === firstSegment);
	if (!locale) return { localePrefix: "", pathname };

	return {
		localePrefix: locale === routing.defaultLocale ? "" : `/${locale}`,
		pathname: pathname.slice(`/${locale}`.length) || "/",
	};
}

function matchesRoute(pathname: string, route: string): boolean {
	return pathname === route || pathname.startsWith(`${route}/`);
}

function getRetiredRouteDestination(pathname: string): string | undefined {
	if (matchesRoute(pathname, "/institution")) return "/student/sections";
	if (pathname === "/library") return "/student";
	if (["/catalog", "/course", "/game"].some((route) => matchesRoute(pathname, route))) return "/student";

	return undefined;
}

function redirectToPath(request: NextRequest, localePrefix: string, pathname: string, backTo?: string): NextResponse {
	const url = request.nextUrl.clone();
	url.pathname = `${localePrefix}${pathname}`;
	url.search = "";
	if (backTo) url.searchParams.set("backTo", backTo);

	return NextResponse.redirect(url);
}

const legacyAcquisitionRoute = /^\/section-game-listing\/([0-9a-f-]{36})\/acquire(\/success)?\/?$/i;
const legacyRedemptionRoute = /^\/redeem\/([0-9a-f-]{36})\/?$/i;

function localizeRequest(request: NextRequest) {
	// Next can run the proxy again for next-intl's internal default-locale rewrite.
	if (matchesRoute(request.nextUrl.pathname, "/" + routing.defaultLocale)
		&& request.headers.get("x-next-intl-locale") === routing.defaultLocale) {
		return NextResponse.next();
	}
	return intlMiddleware(request);
}

export default async function proxy(request: NextRequest) {
	if (matchesRoute(request.nextUrl.pathname, "/api/v1")) {
		const origin = request.headers.get("origin");
		const host = request.headers.get("host") ?? request.nextUrl.host;
		if (origin && origin !== request.nextUrl.protocol + "//" + host) {
			return new NextResponse(null, { status: 403 });
		}
		return NextResponse.next();
	}

	const { localePrefix, pathname } = getLocalePath(request.nextUrl.pathname);
	if (pathname === "/" || pathname === "/auth" || pathname.startsWith("/auth/")) return localizeRequest(request);

	const legacyAcquisition = legacyAcquisitionRoute.exec(pathname) ?? legacyRedemptionRoute.exec(pathname);
	if (legacyAcquisition) {
		const url = request.nextUrl.clone();
		url.pathname = `${localePrefix}/section/listing/${legacyAcquisition[1]}/acquire${legacyAcquisition[2] ?? ""}`;
		return NextResponse.redirect(url, { headers: { "Referrer-Policy": "no-referrer" } });
	}

	// The acquisition page preserves an emailed fragment client-side before sending a signed-out user to sign-in.
	if (isSectionAcquisitionPath(pathname)) return localizeRequest(request);

	const cookie = request.headers.get("cookie");
	let session: SessionResponse | undefined;
	try {
		const response = await fetch(`${apiOrigin}/api/v1/auth/session`, {
			cache: "no-store",
			headers: cookie ? { cookie } : undefined,
			signal: AbortSignal.timeout(3000),
		});
		if (response.ok) session = await response.json() as SessionResponse;
	} catch {
		session = undefined;
	}

	const retiredRouteDestination = getRetiredRouteDestination(pathname);
	if (!session) {
		const returnPath = `${pathname}${request.nextUrl.search}`;
		const acquisitionPath = getSafeSectionReturnPath(returnPath);
		const billingPath = /^\/billing\?attemptId=[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(returnPath) ? returnPath : undefined;
		return redirectToPath(request, localePrefix, "/auth/login", retiredRouteDestination ?? acquisitionPath ?? billingPath ?? pathname);
	}

	if (retiredRouteDestination) return redirectToPath(request, localePrefix, retiredRouteDestination);

	if (matchesRoute(pathname, "/instructor") && !session.roles.includes("instructor")) {
		return redirectToPath(request, localePrefix, "/student");
	}

	if (matchesRoute(pathname, "/publisher") && !session.roles.includes("publisher_member")) {
		return redirectToPath(request, localePrefix, "/student");
	}

	return localizeRequest(request);
}

export const config = {
	matcher: ["/api/v1/:path*", "/((?!api|_next|_vercel|.*\\..*).*)"],
};
