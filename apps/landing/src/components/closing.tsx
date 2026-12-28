import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { BRAND, SLOGAN_LINES } from "@cuentala/brand";
import logo from "@cuentala/brand/assets/cuentala.svg";
import { buttonClassName } from "@cuentala/ui/button";
import { links } from "@/config";

const pages = [
	{ href: links.privacy, label: "Privacidad" },
	{ href: links.terms, label: "Términos" },
	{ href: links.support, label: "Soporte" },
];

export function Closing({ note }: { note?: string }) {
	return (
		<footer className="bg-peach gutters pt-12 pb-8 md:pt-16">
			<div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-7">
				<p className="font-display text-[clamp(2.125rem,5vw,3.625rem)] leading-[1.04]">
					{SLOGAN_LINES[0]} <span className="block">{SLOGAN_LINES[1]}</span>
				</p>
				<div className="grid max-w-[25rem] gap-4 md:justify-items-start">
					<p className="text-[1.0625rem] leading-normal">
						{links.register
							? "Entra a tu casa o crea una cuenta para empezar."
							: "¿Ya tienes cuenta? Entra a tu casa. Las cuentas nuevas son solo con invitación."}
					</p>
					<div className="flex flex-wrap items-center gap-x-6 gap-y-2">
						<a className={buttonClassName()} href={links.login}>
							Ingresar
							<ArrowRight
								aria-hidden
								className="transition-transform duration-200 group-hover/action:translate-x-[3px]"
								size={19}
							/>
						</a>
						{links.register && (
							<a className={buttonClassName({ variant: "text" })} href={links.register}>
								Crear una cuenta
							</a>
						)}
					</div>
				</div>
			</div>
			<div className="border-ink/25 mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t pt-6 text-[.9375rem] md:mt-16">
				<Image alt={BRAND.name} className="h-auto w-[128px]" src={logo} width={557} height={104} />
				<nav aria-label="Información">
					<ul className="flex flex-wrap gap-x-6">
						{pages.map(({ href, label }) => (
							<li key={href}>
								<a className="inline-flex min-h-11 items-center hover:underline" href={href}>
									{label}
								</a>
							</li>
						))}
					</ul>
				</nav>
				{note && <p className="basis-full">{note}</p>}
			</div>
		</footer>
	);
}
