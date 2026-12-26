import Image from "next/image";
import type { ReactNode } from "react";
import { BRAND, SLOGAN_LINES } from "@/lib/const/brand";

export function AuthLayout({ children }: { children: ReactNode }) {
	return (
		<div className="flex min-h-dvh flex-col md:flex-row">
			<div className="md:bg-artwork flex min-w-0 flex-col items-center pt-4 md:flex-[1_1_480px] md:items-start md:justify-between md:gap-6 md:px-11 md:pt-9 md:pb-12">
				<Image
					alt={BRAND.name}
					className="order-1 my-[22px] mb-7 h-auto w-[150px] md:order-none md:my-0 md:w-[174px]"
					height={104}
					src="/cuentala.svg"
					width={557}
					unoptimized
				/>
				<Image
					alt="Una llave, una boleta y una ampolleta llevan un sofá entre todos."
					className="h-auto w-full max-w-[300px] self-center mix-blend-multiply md:max-w-[620px] md:mix-blend-normal"
					height={710}
					width={1024}
					src="/mudanza.webp"
					preload
					unoptimized
				/>
				<p className="font-display hidden text-[2.375rem] leading-[1.05] [overflow-wrap:anywhere] md:block">
					{SLOGAN_LINES[0]} <span className="text-danger block">{SLOGAN_LINES[1]}</span>
				</p>
			</div>
			<div className="grid min-w-0 place-items-center px-6 pb-8 md:flex-[1_1_440px] md:px-8 md:py-12">
				<section className="w-full max-w-[400px] min-w-0 [overflow-wrap:anywhere]">
					{children}
				</section>
			</div>
		</div>
	);
}
