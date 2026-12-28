import { BRAND } from "@cuentala/brand";

// `||` also covers a variable that is set but empty.
const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://app.cuentala.cl";

/** A malformed address fails the build instead of shipping a broken link. */
function url(value: string, base?: string) {
	return new URL(value, base).href;
}

export const site = {
	url: url(process.env.NEXT_PUBLIC_SITE_URL || "https://cuentala.cl"),
	title: `${BRAND.name} · Las cuentas de vivir juntos`,
	description:
		"Repartan el arriendo, la luz y las compras de la casa. Vean quién pagó y cuánto le toca a cada uno.",
};

export const links = {
	login: url(process.env.NEXT_PUBLIC_LOGIN_URL || "/login", appUrl),
	/** Null while registration is private. */
	register: process.env.NEXT_PUBLIC_REGISTER_URL
		? url(process.env.NEXT_PUBLIC_REGISTER_URL, appUrl)
		: null,
};
