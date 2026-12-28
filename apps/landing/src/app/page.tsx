import type { Metadata } from "next";
import { Assistants } from "@/components/assistants";
import { Closing } from "@/components/closing";
import { Header } from "@/components/header";
import { Hero } from "@/components/hero";
import { HouseTour } from "@/components/house-tour";
import { MotionProvider } from "@/components/motion-provider";
import { Questions } from "@/components/questions";
import { ReceiptDemo } from "@/components/receipt-demo";
import { SkipLink } from "@/components/skip-link";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function LandingPage() {
	return (
		<MotionProvider>
			<SkipLink />
			<Header />
			<main id="contenido" tabIndex={-1}>
				<Hero />
				<ReceiptDemo />
				<HouseTour />
				<Assistants />
				<Questions />
			</main>
			<Closing note="Las personas y los montos de esta página son de ejemplo." />
		</MotionProvider>
	);
}
