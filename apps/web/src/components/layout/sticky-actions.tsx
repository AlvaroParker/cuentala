"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "@cuentala/ui/cn";

interface StickyActionsProps {
	summary?: ReactNode;
	children: ReactNode;
	className?: string;
}

export function StickyActions({ summary, children, className }: StickyActionsProps) {
	const ref = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		if (typeof ResizeObserver === "undefined") return;
		const actions = ref.current!;
		const root = document.documentElement;
		const observer = new ResizeObserver(() => {
			// With large text or a short screen, scroll with the page instead of covering it.
			const tall = actions.scrollHeight > window.innerHeight * 0.4;
			actions.toggleAttribute("data-tall", tall);
			root.style.setProperty("--actions-height", tall ? "0px" : `${actions.offsetHeight}px`);
		});
		observer.observe(actions);
		observer.observe(root);
		return () => {
			observer.disconnect();
			root.style.removeProperty("--actions-height");
		};
	}, []);
	return (
		<div
			ref={ref}
			data-sticky-actions=""
			className={cn(
				"border-line bg-surface sticky bottom-[var(--mobile-navigation-offset,0px)] z-20 -mx-[20px] mt-auto grid max-h-[40dvh] min-w-0 gap-3 overflow-y-auto border-t px-[20px] pt-3.5 pb-[max(18px,env(safe-area-inset-bottom))] data-tall:static data-tall:max-h-none data-tall:overflow-visible max-[340px]:-mx-[14px] max-[340px]:px-[14px] md:static md:mx-0 md:mt-0 md:max-h-none md:gap-5 md:overflow-visible md:border-0 md:p-0",
				className,
			)}
		>
			{summary}
			{children}
		</div>
	);
}
