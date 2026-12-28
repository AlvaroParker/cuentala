import Image from "next/image";
import Link from "next/link";
import { BRAND } from "@cuentala/brand";
import logo from "@cuentala/brand/assets/cuentala.svg";
import { buttonClassName } from "@cuentala/ui/button";
import { links } from "@/config";

const sections = [
	{ href: "/#ejemplo", label: "Cómo funciona" },
	{ href: "/#casa", label: "Tu casa al día" },
	{ href: "/#asistentes", label: "Asistentes de IA" },
	{ href: "/#preguntas", label: "Preguntas" },
];

export function Header() {
	return (
		<header className="gutters flex min-h-[68px] items-center justify-between gap-5 md:min-h-[92px]">
			<Link className="flex min-h-11 shrink-0 items-center rounded-lg hover:opacity-80" href="/">
				<Image
					alt={BRAND.name}
					className="h-auto w-[134px] md:w-[180px]"
					src={logo}
					width={557}
					height={104}
					loading="eager"
				/>
			</Link>
			<nav aria-label="Principal" className="flex items-center gap-[34px]">
				<ul className="hidden gap-[34px] font-bold min-[1041px]:flex">
					{sections.map(({ href, label }) => (
						<li key={href}>
							<a
								className="inline-flex min-h-11 items-center decoration-2 hover:underline"
								href={href}
							>
								{label}
							</a>
						</li>
					))}
				</ul>
				<a
					className={buttonClassName({
						className: "max-md:min-h-11 max-md:px-[18px] max-md:py-2.5 max-md:text-[.9375rem]",
					})}
					href={links.login}
				>
					Ingresar
				</a>
			</nav>
		</header>
	);
}
