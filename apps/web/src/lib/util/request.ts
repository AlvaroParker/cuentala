const MAX_ADDRESS_LENGTH = 120;
export const REQUEST_PATH_HEADER = "x-depto-request-path";

/** Accepts only same-site paths for post-action redirects, so links cannot send people elsewhere. */
export function safeLocalPath(value: string | string[] | null | undefined): string {
	if (typeof value !== "string" || !value.startsWith("/")) return "/";
	// Resolve like a browser would, so tricks such as "/\evil.com" or "//evil.com" cannot leave.
	const base = "http://local.invalid";
	try {
		const resolved = new URL(value, base);
		// Normalizing "/.//evil.com" yields "//evil.com", which would leave the site once reparsed.
		if (resolved.origin !== base || resolved.pathname.startsWith("//")) return "/";
		return `${resolved.pathname}${resolved.search}${resolved.hash}`;
	} catch {
		return "/";
	}
}

/** Carries where the visitor was going to the next step, unless it was just the home page. */
export function withCallback(path: string, callbackUrl: string): string {
	return callbackUrl === "/" ? path : `${path}?${new URLSearchParams({ callbackUrl })}`;
}

/** A household choice must never send the visitor straight back to the chooser. */
export function householdDestination(value: string | string[] | null | undefined): string {
	const path = safeLocalPath(value);
	if (/^\/households(?:[/?#]|$)/.test(path)) return "/";
	try {
		decodeURI(path);
		return path;
	} catch {
		return "/";
	}
}

export function getClientAddress(request: Request): string {
	const cloudflareAddress = request.headers.get("cf-connecting-ip")?.trim();
	if (cloudflareAddress) return cloudflareAddress.slice(0, MAX_ADDRESS_LENGTH);

	const forwardedAddress = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
	if (forwardedAddress) return forwardedAddress.slice(0, MAX_ADDRESS_LENGTH);

	return "unknown";
}
