"use client";

import { createContext, type ReactNode, useContext } from "react";
import type { PublicPages } from "@/lib/util/public-pages";

const PublicPagesContext = createContext<PublicPages | null>(null);

/** Some of these screens render in the browser, where the installation's settings are unknown. */
export function PublicPagesProvider({
	children,
	pages,
}: {
	children: ReactNode;
	pages: PublicPages | null;
}) {
	return <PublicPagesContext value={pages}>{children}</PublicPagesContext>;
}

/** The texts to accept before creating an account, or null while none is in force. */
export function useLegalTexts() {
	const pages = useContext(PublicPagesContext);
	return pages?.legalVersion ? { ...pages, legalVersion: pages.legalVersion } : null;
}

export function LegalLinks() {
	const pages = useContext(PublicPagesContext);
	if (!pages) return null;
	return (
		<nav
			aria-label="Información de Cuentala"
			className="text-ink-muted mt-6 flex flex-wrap justify-center gap-x-5 text-sm"
		>
			{(
				[
					["Privacidad", pages.privacy],
					["Términos", pages.terms],
					["Soporte", pages.support],
				] as const
			).map(([label, href]) => (
				<a
					className="hover:text-ink inline-flex min-h-11 items-center hover:underline"
					href={href}
					key={href}
				>
					{label}
				</a>
			))}
		</nav>
	);
}
