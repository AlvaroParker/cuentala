import { BRAND } from "@cuentala/brand";
import { readPublication } from "@/lib/publication";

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
	recover: url("/recover", appUrl),
	settings: url("/settings", appUrl),
	account: url("/settings/account", appUrl),
	deleteAccount: url("/settings/account#eliminar-cuenta", appUrl),
	assistants: url("/settings/data", appUrl),
	export: url("/settings/data#exportar", appUrl),
	privacy: "/privacidad",
	terms: "/terminos",
	support: "/soporte",
};

/** Null until whoever runs the service completes it. The legal pages are drafts until then. */
export const publication = readPublication({
	address: process.env.NEXT_PUBLIC_PUBLISHER_ADDRESS,
	email: process.env.NEXT_PUBLIC_SUPPORT_EMAIL,
	name: process.env.NEXT_PUBLIC_PUBLISHER_NAME,
	version: process.env.NEXT_PUBLIC_LEGAL_VERSION,
});
