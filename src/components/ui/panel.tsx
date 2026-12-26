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
	...props
}: ComponentProps<"p"> & { size?: "default" | "home" }) {
	return (
		<p
			className={cn(
				"font-display max-w-full leading-none [overflow-wrap:anywhere]",
				size === "home" ? "text-[3.5rem] md:text-[4.5rem]" : "text-[2.75rem] md:text-[3.125rem]",
				className,
			)}
			{...props}
		/>
	);
}
