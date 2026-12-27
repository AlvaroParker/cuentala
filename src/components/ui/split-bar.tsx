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
	/** A pinned preview keeps every label on the same row. */
	scroll?: boolean;
}

export function SplitBar({
	parts,
	variant = "large",
	currency = "CLP",
	label = "Reparto",
	className,
	scroll = false,
}: SplitBarProps) {
	const colors = usePersonColors();
	const thin = variant === "thin";
	if (!parts.length) return null;
	const total = parts.reduce((sum, part) => sum + part.amountMinor, 0);
	const separate = !thin && total > 0 && parts.some((part) => part.amountMinor < total / 5);
	const list = (
		<ul
			aria-label={label}
			className={cn(
				"text-ink flex min-w-0 gap-[3px]",
				thin ? "h-[14px]" : !scroll && "flex-wrap",
				// The strip uses the first 16px of label padding. Preserve the height of wrapped rows too.
				separate && "gap-y-[19px] pt-[16px]",
				scroll && separate && "grid min-w-max auto-cols-fr grid-flow-col",
				thin && className,
			)}
		>
			{parts.map(({ participantId, name, amountMinor, valueLabel, previousAmountMinor }) => (
				<li
					key={participantId}
					className={cn(
						"basis-0 transition-[flex-grow,background-color] duration-200",
						thin
							? "min-w-0 rounded-[5px]"
							: separate
								? "min-h-[42px] max-w-full md:min-h-[56px]"
								: "min-h-[58px] max-w-full rounded-[10px] md:min-h-[72px]",
						scroll && "min-w-min",
					)}
					style={{
						backgroundColor: separate ? undefined : personColor(colors, participantId),
						flexGrow: separate || !total ? 1 : Math.max(0, amountMinor),
					}}
				>
					<span
						className={
							thin
								? "sr-only"
								: cn(
										"flex h-full min-w-[4.625rem] flex-col justify-center gap-px px-[10px] py-2 text-sm leading-[1.3] font-semibold max-[340px]:px-[6px] md:px-[14px]",
										separate && "py-[calc(0.5rem-8px)]",
									)
						}
					>
						<span className={cn("[overflow-wrap:anywhere]", scroll && "w-0 min-w-full truncate")}>
							{separate && (
								<span
									aria-hidden
									className="mr-1 inline-block size-2 rounded-full"
									style={{ backgroundColor: personColor(colors, participantId) }}
								/>
							)}
							{name}
						</span>
						<strong
							className={cn(
								"text-[.9375rem] font-bold [overflow-wrap:break-word] tabular-nums md:text-[1.0625rem]",
								scroll && "whitespace-nowrap",
							)}
						>
							{valueLabel ?? formatMoney(amountMinor, currency)}
						</strong>
						{!thin && previousAmountMinor !== undefined && previousAmountMinor !== amountMinor && (
							<small
								className={cn(
									"text-sm tabular-nums",
									scroll ? "whitespace-nowrap" : "[overflow-wrap:anywhere]",
								)}
							>
								antes {formatMoney(previousAmountMinor, currency)}
							</small>
						)}
					</span>
				</li>
			))}
		</ul>
	);
	if (thin) return list;
	return (
		<div className={cn("relative min-w-0", className)}>
			{separate && (
				<div
					aria-hidden
					className="absolute inset-x-0 top-0 flex h-[14px] [scrollbar-width:none] gap-[3px] overflow-x-auto"
				>
					{parts
						.filter((part) => part.amountMinor > 0)
						.map(({ participantId, amountMinor }) => (
							<span
								key={participantId}
								className="min-w-[3px] basis-0 rounded-[5px]"
								style={{
									backgroundColor: personColor(colors, participantId),
									flexGrow: amountMinor,
								}}
							/>
						))}
				</div>
			)}
			{scroll ? (
				<div className="[scrollbar-width:thin] overflow-x-auto overscroll-x-contain">{list}</div>
			) : (
				list
			)}
		</div>
	);
}
