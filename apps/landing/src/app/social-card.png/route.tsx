import { ImageResponse } from "next/og";
import { SocialCard, socialCardSize } from "@cuentala/brand/social-card";
import { site } from "@/config";

export const dynamic = "force-static";

// A route with an extension, because a static host picks the content type from the file name.
export function GET() {
	return new ImageResponse(
		<SocialCard topics="Arriendo · Cuentas · Compras" host={new URL(site.url).host} />,
		socialCardSize,
	);
}
