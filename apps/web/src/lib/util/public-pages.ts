import "server-only";

import { getBindings } from "@/lib/db/bindings";

/** The pages that explain who runs this installation and what it does with personal data. */
export interface PublicPages {
	/** The version people must accept to create an account, or null while none is in force. */
	legalVersion: string | null;
	privacy: string;
	support: string;
	terms: string;
}

/** Null when this installation publishes no pages of its own, so nothing links to them. */
export function getPublicPages(): PublicPages | null {
	const { LEGAL_VERSION, PUBLIC_SITE_URL } = getBindings();
	if (!PUBLIC_SITE_URL || !URL.canParse(PUBLIC_SITE_URL)) return null;
	const { origin, protocol } = new URL(PUBLIC_SITE_URL);
	if (protocol !== "https:" && protocol !== "http:") return null;
	return {
		legalVersion: LEGAL_VERSION && /^\d{4}-\d{2}-\d{2}$/.test(LEGAL_VERSION) ? LEGAL_VERSION : null,
		privacy: `${origin}/privacidad`,
		support: `${origin}/soporte`,
		terms: `${origin}/terminos`,
	};
}
