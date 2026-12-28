import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import ampolleta from "@cuentala/brand/assets/ampolleta.webp";
import boleta from "@cuentala/brand/assets/boleta.webp";
import llave from "@cuentala/brand/assets/llave.webp";
import mudanza from "@cuentala/brand/assets/mudanza.webp";
import type { ReactNode } from "react";

const illustrations = { ampolleta, boleta, llave, mudanza };

interface EmptyStateProps {
	action?: ReactNode;
	description?: ReactNode;
	icon?: LucideIcon;
	illustration?: keyof typeof illustrations;
	title: string;
}

export function EmptyState({
	action,
	description,
	icon: Icon,
	illustration,
	title,
}: EmptyStateProps) {
	const wide = illustration === "mudanza";
	return (
		<div className="flex min-w-0 flex-col items-center gap-3 py-10 text-center [overflow-wrap:anywhere]">
			{illustration ? (
				<Image
					alt=""
					className={wide ? "h-auto max-w-full mix-blend-multiply" : "rounded-full"}
					height={wide ? 243 : 112}
					src={illustrations[illustration]}
					width={wide ? 350 : 112}
					unoptimized
				/>
			) : Icon ? (
				<Icon aria-hidden size={28} />
			) : null}
			<h2 className="font-display text-[1.5625rem] leading-[1.08] md:text-[1.75rem]">{title}</h2>
			{description && <p className="text-ink-muted max-w-md text-[.9375rem]">{description}</p>}
			{action}
		</div>
	);
}
