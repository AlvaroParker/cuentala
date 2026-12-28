import { ImageResponse } from "next/og";
import { SocialCard, socialCardAlt, socialCardSize } from "@cuentala/brand/social-card";
import { metadataBase } from "@/lib/util/metadata-base";

export const alt = socialCardAlt;
export const size = socialCardSize;
export const contentType = "image/png";

export default async function OpenGraphImage() {
	const base = await metadataBase();
	return new ImageResponse(
		<SocialCard topics="Gastos · Comprobantes · Reembolsos" host={base?.host} />,
		size,
	);
}
