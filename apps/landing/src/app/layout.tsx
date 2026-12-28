import type { Metadata, Viewport } from "next";
import { BRAND } from "@cuentala/brand";
import favicon from "@cuentala/brand/assets/favicon.svg";
import { fontVariables } from "@cuentala/brand/fonts";
import { socialCardAlt, socialCardSize } from "@cuentala/brand/social-card";
import { site } from "@/config";
import "./globals.css";

const card = { url: "/social-card.png", alt: socialCardAlt, ...socialCardSize };

export const metadata: Metadata = {
	applicationName: BRAND.name,
	description: site.description,
	icons: { icon: favicon.src },
	metadataBase: new URL(site.url),
	openGraph: {
		description: site.description,
		images: card,
		locale: "es_CL",
		siteName: BRAND.name,
		title: site.title,
		type: "website",
		url: "/",
	},
	title: { default: site.title, template: `%s · ${BRAND.name}` },
	twitter: {
		card: "summary_large_image",
		description: site.description,
		images: card,
		title: site.title,
	},
};

export const viewport: Viewport = {
	initialScale: 1,
	themeColor: "#fff9f7",
	viewportFit: "cover",
	width: "device-width",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
	return (
		<html className={fontVariables} data-scroll-behavior="smooth" lang="es-CL">
			<body className="font-sans antialiased">{children}</body>
		</html>
	);
}
