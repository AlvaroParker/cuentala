"use client";

import { usePersonColors } from "@/components/ui/avatar";
import { cn } from "@/lib/util/cn";
import { formatMoney } from "@/lib/util/format";
import { personColor } from "@/lib/util/person-colors";

export interface SplitPart {
	participantId: string;
	name: string;
	amountMinor: number;
	/** For a preset the proportional value can be a percentage or a weight. */
	valueLabel?: string;
	/** A prior share to compare while editing an existing expense. */
	previousAmountMinor?: number;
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
			className={cn("text-ink flex min-w-0 gap-[3px]", thin ? "h-[14px]" : "flex-wrap", className)}
		>
			{parts.map(({ participantId, name, amountMinor, valueLabel, previousAmountMinor }) => (
				<li
					key={participantId}
					className={cn(
						"basis-0 transition-[flex-grow,background-color] duration-200",
						thin
							? "min-w-0 rounded-[5px]"
							: "min-h-[58px] max-w-full rounded-[10px] md:min-h-[72px]",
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
								: "flex h-full min-w-[4.625rem] flex-col justify-center gap-px px-[10px] py-2 text-sm leading-[1.3] font-semibold max-[340px]:px-[6px] md:px-[14px]"
						}
					>
						<span className="[overflow-wrap:anywhere]">{name}</span>
						<strong className="text-[.9375rem] font-bold [overflow-wrap:break-word] tabular-nums md:text-[1.0625rem]">
							{valueLabel ?? formatMoney(amountMinor, currency)}
						</strong>
						{!thin && previousAmountMinor !== undefined && previousAmountMinor !== amountMinor && (
							<small className="text-sm whitespace-nowrap tabular-nums">
								antes {formatMoney(previousAmountMinor, currency)}
							</small>
						)}
					</span>
				</li>
			))}
		</ul>
	);
}
