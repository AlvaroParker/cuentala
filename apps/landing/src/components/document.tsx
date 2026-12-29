import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BRAND } from "@cuentala/brand";
import { publication } from "@/config";
import { formatVersion } from "@/lib/publication";
import { Closing } from "./closing";
import { Header } from "./header";
import { SkipLink } from "./skip-link";

export interface DocumentSection {
	body: ReactNode;
	id: string;
	title: string;
}

export function documentMetadata(title: string, description: string, path: string): Metadata {
	return {
		alternates: { canonical: path },
		description,
		openGraph: { description, locale: "es_CL", siteName: BRAND.name, title, url: path },
		// A draft is reachable from the site, but it is not a text anyone should find and rely on.
		robots: publication ? undefined : { index: false },
		title,
		twitter: { card: "summary", description, title },
	};
}

export function Notice({ children }: { children: ReactNode }) {
	return (
		<p className="bg-blush mt-6 max-w-[42em] rounded-[22px] px-[21px] py-4" role="note">
			{children}
		</p>
	);
}

/** The date a legal text takes effect, or that it does not apply yet. */
export function LegalStatus() {
	return publication ? (
		<p className="text-ink-muted mt-4">
			Versión vigente desde el{" "}
			<time dateTime={publication.version}>{formatVersion(publication.version)}</time>.
		</p>
	) : (
		<Notice>
			<strong>Esto es un borrador.</strong> Todavía no rige. Falta decir quién opera {BRAND.name},
			cómo contactarlo y desde qué fecha vale este texto.
		</Notice>
	);
}

/** A long text with its index beside it on wide screens. */
export function DocumentPage({
	lead,
	sections,
	status,
	title,
}: {
	lead: string;
	sections: DocumentSection[];
	/** Whether the page can be relied on yet. */
	status: ReactNode;
	title: string;
}) {
	return (
		<>
			<SkipLink />
			<Header />
			<main
				className="gutters pt-8 pb-[60px] text-[1.0625rem] leading-[1.6] md:pt-14 md:pb-[104px]"
				id="contenido"
				tabIndex={-1}
			>
				<h1 className="font-display text-[clamp(2.375rem,5vw,3.875rem)] leading-[1.04]">{title}</h1>
				<p className="mt-4 max-w-[34em] text-lg leading-normal md:text-xl">{lead}</p>
				{status}
				<div className="mt-10 grid gap-x-[72px] md:mt-14 lg:grid-cols-[15rem_minmax(0,42.5rem)]">
					<nav aria-label="En esta página" className="hidden lg:block">
						<ul className="sticky top-8 grid text-[.9375rem] leading-snug">
							{sections.map(({ id, title: name }) => (
								<li key={id}>
									<a
										className="text-ink-muted hover:text-ink inline-flex min-h-9 items-center py-1.5 hover:underline"
										href={`#${id}`}
									>
										{name}
									</a>
								</li>
							))}
						</ul>
					</nav>
					<div className="grid gap-10 md:gap-12">
						{sections.map(({ body, id, title: name }) => (
							<section
								aria-labelledby={`${id}-titulo`}
								className="grid scroll-mt-8 gap-4"
								id={id}
								key={id}
							>
								<h2
									className="font-display text-[1.625rem] leading-[1.15] md:text-[2rem]"
									id={`${id}-titulo`}
								>
									{name}
								</h2>
								{body}
							</section>
						))}
					</div>
				</div>
			</main>
			<Closing />
		</>
	);
}

export function Facts({ items }: { items: { body: ReactNode; name: string }[] }) {
	return (
		<dl className="border-line-strong border-b">
			{items.map(({ body, name }) => (
				<div
					className="border-line-strong grid gap-x-6 gap-y-1 border-t py-4 sm:grid-cols-[11rem_minmax(0,1fr)]"
					key={name}
				>
					<dt className="font-bold">{name}</dt>
					<dd className="text-ink-muted">{body}</dd>
				</div>
			))}
		</dl>
	);
}

export function Points({ children }: { children: ReactNode }) {
	return <ul className="marker:text-danger grid list-disc gap-2 pl-5">{children}</ul>;
}

export function TextLink({ children, href }: { children: ReactNode; href: string }) {
	return (
		<a className="font-bold underline underline-offset-2 hover:decoration-2" href={href}>
			{children}
		</a>
	);
}

/** Who runs the service. The text is the same wherever the law asks for it. */
export function Publisher({ children }: { children: string }) {
	if (!publication)
		return <p>Aquí irán el nombre, la comuna y el correo de quien opera {BRAND.name}.</p>;
	const { comuna, name } = publication;
	return (
		<p>
			<strong>{name}</strong> {children} Su domicilio está en la comuna de {comuna}, Chile, y su
			correo es <ContactEmail />.
		</p>
	);
}

export function ContactEmail() {
	if (!publication) return <span>el correo que publicaremos aquí</span>;
	return <TextLink href={`mailto:${publication.email}`}>{publication.email}</TextLink>;
}
