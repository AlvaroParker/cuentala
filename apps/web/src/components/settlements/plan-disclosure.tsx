"use client";

import type { ReactNode } from "react";
import { Disclosure } from "@/components/ui/disclosure";

/** Keep the first line of an expanded breakdown above the mobile navigation. */
export function PlanDisclosure({
	children,
	summary,
	open = false,
}: {
	children: ReactNode;
	summary: string;
	open?: boolean;
}) {
	return (
		<Disclosure
			summary={summary}
			className="mt-8"
			data-statement="debts"
			open={open}
			onToggle={({ currentTarget }) => {
				const summary = currentTarget.querySelector("summary");
				if (currentTarget.open && summary?.matches(":focus")) {
					summary.scrollIntoView({ block: "nearest", behavior: "instant" });
				}
			}}
		>
			{children}
		</Disclosure>
	);
}
