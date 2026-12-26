"use client";

import { usePersonColors } from "@/components/ui/avatar";
import { cn } from "@/lib/util/cn";
import { formatMoney } from "@/lib/util/format";
import { personColor } from "@/lib/util/person-colors";

export interface SplitPart {
	participantId: string;
	name: string;
	amountMinor: number;
}

interface SplitBarProps {
	parts: readonly SplitPart[];
	variant?: "large" | "thin";
	currency?: string;
	label?: string;
	className?: string;
}

export function SplitBar({
	parts,
	variant = "large",
	currency = "CLP",
	label = "Reparto",
	className,
}: SplitBarProps) {
	const colors = usePersonColors();
	const thin = variant === "thin";
	const empty = parts.every((part) => part.amountMinor === 0);
	if (!parts.length) return null;
	return (
		<ul
			aria-label={label}
			className={cn("text-ink flex min-w-0 gap-[3px]", thin ? "h-3.5" : "flex-wrap", className)}
		>
			{parts.map(({ participantId, name, amountMinor }) => (
				<li
					key={participantId}
					className={cn(
						"min-w-0 basis-0 transition-[flex-grow,background-color] duration-200",
						thin
							? "rounded-[5px]"
							: "min-h-[58px] min-w-[min(100%,4.625rem)] rounded-[10px] md:min-h-18",
					)}
					style={{
						backgroundColor: personColor(colors, participantId),
						flexGrow: empty ? 1 : Math.max(0, amountMinor),
					}}
				>
					<span
						className={
							thin
								? "sr-only"
								: "flex h-full flex-col justify-center gap-px px-2.5 py-2 text-sm leading-[1.3] font-semibold [overflow-wrap:anywhere] md:px-3.5"
						}
					>
						<span>{name}</span>
						<strong className="text-[.9375rem] tabular-nums md:text-[1.0625rem]">
							{formatMoney(amountMinor, currency)}
						</strong>
					</span>
				</li>
			))}
		</ul>
	);
}
