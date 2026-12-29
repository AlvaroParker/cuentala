import Image from "next/image";
import boleta from "@cuentala/brand/assets/boleta.webp";
import logo from "@cuentala/brand/assets/cuentala.svg";
import llave from "@cuentala/brand/assets/llave.webp";
import mudanza from "@cuentala/brand/assets/mudanza.webp";
import type { ReactNode } from "react";
import { BRAND, SLOGAN_LINES } from "@cuentala/brand";
import { cn } from "@cuentala/ui/cn";
import { LegalLinks } from "@/components/auth/legal-links";

const artworks = { boleta, llave, mudanza };

export type AuthArtwork = keyof typeof artworks;

export function AuthLayout({ children, artwork }: { children: ReactNode; artwork?: AuthArtwork }) {
	const login = !artwork;
	const round = artwork === "llave" || artwork === "boleta";
	return (
		<div
			className={cn(
				"flex min-h-dvh flex-col md:flex-row",
				!login && "md:grid md:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]",
			)}
		>
			<div
				className={cn(
					"flex min-w-0 flex-col md:sticky md:top-0 md:h-dvh md:items-start md:justify-between md:gap-6 md:overflow-auto md:px-11 md:py-9",
					login
						? "md:bg-artwork items-center pt-4 md:flex-[1_1_480px] md:pb-12"
						: "md:bg-auth mx-auto w-full max-w-[460px] px-5 pt-[26px] pb-[22px] md:max-w-none",
				)}
			>
				<Image
					alt={BRAND.name}
					className={cn(
						"h-auto",
						login
							? "order-1 mt-[22px] mb-7 w-[150px] md:order-none md:my-0 md:w-[174px]"
							: "w-[140px] md:w-[172px]",
					)}
					height={104}
					src={logo}
					width={557}
					loading="eager"
					unoptimized
				/>
				<Image
					alt={login ? "Una llave, una boleta y una ampolleta llevan un sofá entre todos." : ""}
					className={cn(
						"h-auto w-full self-center mix-blend-multiply md:min-h-0 md:object-contain",
						login ? "max-w-[300px] md:max-w-[620px] md:mix-blend-normal" : "hidden md:block",
						round ? "max-w-[320px] rounded-full" : "",
						artwork === "mudanza" && "max-w-[560px]",
					)}
					height={round ? 320 : 710}
					width={round ? 320 : 1024}
					src={artworks[artwork ?? "mudanza"]}
					loading={login ? "eager" : "lazy"}
					unoptimized
				/>
				<p
					className={cn(
						"font-display hidden leading-[1.05] [overflow-wrap:anywhere] md:[@media(height>=36rem)]:block",
						login ? "text-[2.375rem]" : "text-4xl",
					)}
				>
					{SLOGAN_LINES[0]} <span className="text-danger block">{SLOGAN_LINES[1]}</span>
				</p>
			</div>
			<div
				className={cn(
					"grid min-w-0 place-items-center md:px-8 md:py-12",
					login ? "px-6 pb-8 md:flex-[1_1_440px]" : "px-5 pb-9",
				)}
			>
				<section
					className={cn(
						"w-full min-w-0 [overflow-wrap:anywhere]",
						login ? "max-w-[400px]" : "max-w-[420px]",
					)}
				>
					{children}
					<LegalLinks />
				</section>
			</div>
		</div>
	);
}
