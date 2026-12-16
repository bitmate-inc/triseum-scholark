/** @type {import('next').NextConfig} */
import createNextIntlPlugin from "next-intl/plugin";

const apiOrigin = new URL(process.env.API_SERVER_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001").origin;
const portalApiNamespaces = ["auth", "catalog", "instructor", "instructor-invitation", "publisher", "user"];

const nextConfig = {
	async rewrites() {
		return portalApiNamespaces.map((namespace) => ({
			source: "/api/v1/" + namespace + "/:path*",
			destination: apiOrigin + "/api/v1/" + namespace + "/:path*",
		}));
	},
	images: {
		remotePatterns: [
			{
				protocol: "https",
				hostname: "images.unsplash.com",
			},
		],
	},
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withNextIntl(nextConfig);
