import type { Metadata, Viewport } from "next";
import { BRAND } from "@cuentala/brand";
import favicon from "@cuentala/brand/assets/favicon.svg";
import { fontVariables } from "@cuentala/brand/fonts";
import { metadataBase } from "@/lib/util/metadata-base";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
	const { name, description } = BRAND;
	return {
		applicationName: name,
		description,
		icons: { icon: favicon.src },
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
		<html className={fontVariables} data-scroll-behavior="smooth" lang="es-CL">
			<body className="font-sans antialiased">{children}</body>
		</html>
	);
}
