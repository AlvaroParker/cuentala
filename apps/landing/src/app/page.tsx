import type { Metadata } from "next";
import { Assistants } from "@/components/assistants";
import { Closing } from "@/components/closing";
import { Header } from "@/components/header";
import { Hero } from "@/components/hero";
import { HouseTour } from "@/components/house-tour";
import { MotionProvider } from "@/components/motion-provider";
import { Questions } from "@/components/questions";
import { ReceiptDemo } from "@/components/receipt-demo";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function LandingPage() {
	return (
		<MotionProvider>
			<a
				className="bg-ink text-surface sr-only z-50 rounded-full px-5 py-3 font-bold focus:not-sr-only focus:absolute focus:top-4 focus:left-4"
				href="#contenido"
			>
				Saltar al contenido
			</a>
			<Header />
			<main id="contenido" tabIndex={-1}>
				<Hero />
				<ReceiptDemo />
				<HouseTour />
				<Assistants />
				<Questions />
			</main>
			<Closing />
		</MotionProvider>
	);
}
