import type { Metadata, Viewport } from "next";
import { Figtree, Fraunces } from "next/font/google";
import { BRAND } from "@/lib/const/brand";
import { metadataBase } from "@/lib/util/metadata-base";
import "./globals.css";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const fraunces = Fraunces({
	variable: "--font-fraunces",
	subsets: ["latin"],
	axes: ["opsz"],
});

export async function generateMetadata(): Promise<Metadata> {
	const { name, description } = BRAND;
	return {
		applicationName: name,
		description,
		icons: { icon: "/favicon.svg" },
		metadataBase: await metadataBase(),
		openGraph: {
			description,
			locale: "es_CL",
			siteName: name,
			title: name,
			type: "website",
			url: "/",
		},
		title: { default: name, template: `%s · ${name}` },
		twitter: { card: "summary_large_image", description, title: name },
	};
}

export const viewport: Viewport = {
	initialScale: 1,
	viewportFit: "cover",
	width: "device-width",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
	return (
		<html
			className={`${figtree.variable} ${fraunces.variable}`}
			data-scroll-behavior="smooth"
			lang="es-CL"
		>
			<body className="font-sans antialiased">{children}</body>
		</html>
	);
}
