import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";

interface EmptyStateProps {
	action?: ReactNode;
	description?: ReactNode;
	icon?: LucideIcon;
	illustration?: "mudanza" | "boleta" | "ampolleta" | "llave";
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
					src={`/${illustration}.webp`}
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
