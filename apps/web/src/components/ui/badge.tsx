import type { ReactNode } from "react";
import { cn } from "@cuentala/ui/cn";

interface BadgeProps {
	children: ReactNode;
	className?: string;
	tone?: "neutral" | "pending" | "paid" | "settled";
}

export function Badge({ children, className, tone = "neutral" }: BadgeProps) {
	return (
		<span
			className={cn(
				"inline-flex max-w-full items-center rounded-full px-2.5 py-[3px] text-sm leading-[1.4] font-semibold [overflow-wrap:anywhere]",
				tone === "neutral" && "bg-paper-strong text-ink",
				tone === "pending" && "bg-peach text-ink",
				tone === "paid" && "bg-mint text-ink",
				tone === "settled" && "bg-blush text-ink",
				className,
			)}
		>
			{children}
		</span>
	);
}
