import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { unavailablePageResponse } from "@/lib/auth/unavailable";
import { REQUEST_PATH_HEADER } from "@/lib/util/request";

// OpenNext Cloudflare requires Edge middleware; Next.js `proxy.ts` always uses the unsupported
// Node.js middleware runtime. Keep this convention until OpenNext supports Node.js middleware.
export default auth((request) => {
	if (request.auth?.storageUnavailable) return unavailablePageResponse();
	const path = request.nextUrl.pathname + request.nextUrl.search;
	if (request.auth?.user) {
		// Server components don't receive the URL. Always replace any client-supplied value.
		const headers = new Headers(request.headers);
		headers.set(REQUEST_PATH_HEADER, path);
		return NextResponse.next({ request: { headers } });
	}
	const loginUrl = new URL("/login", request.url);
	loginUrl.searchParams.set("callbackUrl", path);
	return NextResponse.redirect(loginUrl);
});

export const config = {
	matcher: [
		"/",
		"/expenses/:path*",
		"/statements/:path*",
		"/settlements/:path*",
		"/departures/:path*",
		"/former/:path*",
		"/settings/:path*",
		"/household/:path*",
		"/households/:path*",
		"/transfers/:path*",
	],
};
