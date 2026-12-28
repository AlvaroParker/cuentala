import Image from "next/image";
import type { Metadata } from "next";
import ampolleta from "@cuentala/brand/assets/ampolleta.webp";
import { ButtonLink } from "@cuentala/ui/button";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NotFound() {
	return (
		<main className="gutters grid min-h-dvh place-content-center justify-items-center gap-4 py-16 text-center">
			<Image alt="" className="rounded-full" src={ampolleta} width={150} height={150} />
			<h1 className="font-display text-[2.0625rem] leading-[1.08] md:text-[2.875rem]">
				No encontramos esta página.
			</h1>
			<p className="text-ink-muted">Puede que el enlace esté incompleto o ya no exista.</p>
			<ButtonLink href="/">Volver al inicio</ButtonLink>
		</main>
	);
}
