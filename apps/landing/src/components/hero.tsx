import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { SLOGAN_LINES } from "@cuentala/brand";
import artwork from "@cuentala/brand/assets/mudanza-cuadrada.webp";
import { buttonClassName } from "@cuentala/ui/button";
import { site } from "@/config";

export function Hero() {
	return (
		<section className="lg:grid lg:min-h-[min(760px,50vw)] lg:grid-cols-2">
			<div className="bg-blush flex flex-col justify-center gap-[22px] px-[max(20px,min(40px,4vw))] pt-11 pb-11 md:gap-[26px] md:py-16 lg:pl-[max(40px,calc(50vw-592px))]">
				<h1 className="font-display text-[clamp(3.125rem,7.2vw,5.75rem)] leading-[.98] tracking-[-0.04em]">
					Las cuentas de vivir juntos.
				</h1>
				<p className="max-w-[30em] text-lg leading-normal md:text-xl">{site.description}</p>
				<div className="flex flex-wrap items-center gap-x-[26px] gap-y-2.5">
					<a
						className={buttonClassName({
							className: "min-h-[60px] px-7 py-4 text-lg md:px-8",
						})}
						href="#ejemplo"
					>
						Repartir una cuenta
						<ArrowRight
							aria-hidden
							className="transition-transform duration-200 group-hover/action:translate-x-[3px]"
							size={19}
						/>
					</a>
					<a
						className={buttonClassName({ variant: "text", className: "text-[1.0625rem]" })}
						href="#casa"
					>
						Explorar la app
					</a>
				</div>
			</div>
			<figure className="bg-artwork relative min-w-0 overflow-hidden max-lg:mx-auto max-lg:w-full">
				<Image
					alt="Una llave, una boleta y una ampolleta llevan un sofá entre las tres."
					className="aspect-square w-full object-cover max-lg:mx-auto max-lg:max-w-[720px] lg:absolute lg:inset-0 lg:aspect-auto lg:h-full lg:object-contain"
					src={artwork}
					fetchPriority="high"
					loading="eager"
				/>
				<figcaption className="font-display absolute inset-x-0 bottom-[6%] px-4 text-center text-[clamp(1.75rem,8vw,2.75rem)] leading-[1.04] lg:text-[clamp(2.25rem,3.4vw,2.75rem)]">
					{SLOGAN_LINES[0]} <span className="text-danger block">{SLOGAN_LINES[1]}</span>
				</figcaption>
			</figure>
		</section>
	);
}
