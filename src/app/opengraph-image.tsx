import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/const/brand";
import { metadataBase } from "@/lib/util/metadata-base";

export const alt = `${BRAND.name} · ${BRAND.slogan}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
	const base = await metadataBase();
	return new ImageResponse(
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				width: "100%",
				height: "100%",
				padding: "68px 76px",
				background: "#f9dce5",
				color: "#511431",
			}}
		>
			<div
				style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 52, fontWeight: 700 }}
			>
				<svg height="56" width="56" viewBox="0 0 104 104" fill="none">
					<path
						stroke="#511431"
						strokeWidth="13"
						strokeLinejoin="round"
						d="M52 26C29 -13 -13 29 26 52C-13 75 29 117 52 78C75 117 117 75 78 52C117 29 75 -13 52 26Z"
					/>
				</svg>
				{BRAND.name}
			</div>
			<div style={{ fontSize: 94, lineHeight: 1.06, letterSpacing: "-0.035em", fontWeight: 700 }}>
				{BRAND.slogan}
			</div>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					fontSize: 28,
				}}
			>
				<span>Gastos · Comprobantes · Reembolsos</span>
				<span>{base?.host}</span>
			</div>
		</div>,
		size,
	);
}
