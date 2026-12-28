"use client";

import type { CSSProperties } from "react";
import { usePersonColors } from "./avatar";
import { cn } from "./cn";
import { formatMoney } from "./money";
import { personColor } from "./person-colors";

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
	/** `display` is the tall version for the landing page. */
	variant?: "large" | "thin" | "display";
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
	if (variant === "display")
		return (
			<DisplayBar
				parts={parts}
				total={total}
				currency={currency}
				label={label}
				className={className}
			/>
		);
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
					className="absolute inset-x-0 top-0 flex h-[14px] gap-[3px] overflow-x-auto [scrollbar-width:none]"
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
				<div className="overflow-x-auto overscroll-x-contain [scrollbar-width:thin]">{list}</div>
			) : (
				list
			)}
		</div>
	);
}

function DisplayBar({
	parts,
	total,
	currency,
	label,
	className,
}: Required<Pick<SplitBarProps, "parts" | "currency" | "label">> & {
	total: number;
	className?: string;
}) {
	const colors = usePersonColors();
	const smallest = Math.min(...parts.map((part) => part.amountMinor)) / (total || 1);
	// Blocks hold their labels while the smallest one has room. Otherwise the labels go below.
	const inside = smallest >= 0.3 ? "always" : smallest >= 0.15 ? "wide" : "never";
	const block =
		"grow-(--share) min-w-0 basis-0 rounded-[12px] transition-[flex-grow] duration-300 starting:grow-0 @3xl:rounded-[18px]";
	const share = ({ participantId, amountMinor }: SplitPart) =>
		({
			"--share": amountMinor,
			backgroundColor: personColor(colors, participantId),
		}) as CSSProperties;
	const amount = (part: SplitPart) => part.valueLabel ?? formatMoney(part.amountMinor, currency);

	return (
		<div className={cn("text-ink @container min-w-0", className)}>
			{inside !== "never" && (
				<ul
					aria-label={label}
					className={cn(
						"h-[128px] gap-[3px] @3xl:h-[190px] @3xl:gap-[6px]",
						inside === "wide" ? "hidden @3xl:flex" : "flex",
					)}
				>
					{parts.map((part) => (
						<li
							key={part.participantId}
							className={cn(
								block,
								"flex flex-col justify-between overflow-hidden px-[10px] py-3 @3xl:px-[22px] @3xl:py-5",
							)}
							style={share(part)}
						>
							<span className="truncate font-bold @3xl:text-xl">{part.name}</span>
							<strong className="font-display text-[1.25rem] leading-none whitespace-nowrap @3xl:text-[2.125rem]">
								{amount(part)}
							</strong>
						</li>
					))}
				</ul>
			)}
			{inside !== "always" && (
				<div className={cn("grid content-between gap-4", inside === "wide" && "@3xl:hidden")}>
					<div aria-hidden className="flex h-[72px] gap-[3px] @3xl:h-[112px] @3xl:gap-[6px]">
						{parts
							.filter((part) => part.amountMinor > 0)
							.map((part) => (
								<span key={part.participantId} className={block} style={share(part)} />
							))}
					</div>
					<ul
						aria-label={label}
						className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-3 @3xl:flex @3xl:gap-[6px]"
					>
						{parts.map((part) => (
							<li
								key={part.participantId}
								className="min-w-0 @3xl:min-w-min @3xl:grow-(--share) @3xl:basis-0"
								style={{ "--share": part.amountMinor } as CSSProperties}
							>
								<span className="flex items-center gap-1.5 font-bold">
									<span
										aria-hidden
										className="size-3 shrink-0 rounded-full"
										style={{ backgroundColor: personColor(colors, part.participantId) }}
									/>
									<span className="truncate">{part.name}</span>
								</span>
								<strong className="font-display text-[1.25rem] leading-tight whitespace-nowrap @3xl:text-[1.625rem]">
									{amount(part)}
								</strong>
							</li>
						))}
					</ul>
				</div>
			)}
		</div>
	);
}
