import type { ComponentProps } from "react";
import { cn } from "@/lib/util/cn";

const panels = {
	surface: "border border-line bg-surface text-ink",
	blush: "bg-blush text-ink",
	plum: "bg-ink text-blush",
};

export function Panel({
	tone = "surface",
	className,
	...props
}: ComponentProps<"div"> & { tone?: keyof typeof panels }) {
	return (
		<div
			className={cn("min-w-0 rounded-[20px] px-5 py-[22px] md:p-7", panels[tone], className)}
			{...props}
		/>
	);
}

export function HeroAmount({
	size = "default",
	className,
	children,
	...props
}: ComponentProps<"p"> & { size?: "default" | "home" }) {
	return (
		<p
			className={cn(
				"font-display @container max-w-full min-w-0 leading-none [overflow-wrap:anywhere]",
				size === "home" ? "text-[3.5rem] md:text-[4.5rem]" : "text-[2.75rem] md:text-[3.125rem]",
				className,
			)}
			{...props}
		>
			{typeof children === "string" ? (
				// A long amount gets smaller instead of breaking in the middle of a number.
				<span
					className="block whitespace-nowrap"
					style={{ fontSize: `min(1em, ${(160 / children.length).toFixed(1)}cqi)` }}
				>
					{children}
				</span>
			) : (
				children
			)}
		</p>
	);
}
