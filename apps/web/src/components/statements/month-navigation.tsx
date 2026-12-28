"use client";

import Link from "next/link";
import { useRef } from "react";
import { MonthStepper } from "@/components/ui/month-stepper";
import { formatMonth } from "@/lib/util/format";

export function MonthNavigation({ month, current }: { month: string; current: string }) {
	const date = new Date(month + "-01T00:00:00Z");
	const adjacent = (offset: number) => {
		const next = new Date(date);
		next.setUTCMonth(date.getUTCMonth() + offset);
		return "/statements?month=" + next.toISOString().slice(0, 7);
	};
	const label = formatMonth(month);
	const nav = useRef<HTMLElement>(null);
	return (
		<nav
			aria-label="Mes del estado de cuenta"
			ref={nav}
			tabIndex={-1}
			className="focus-visible:outline-danger flex max-w-full min-w-0 flex-wrap items-center gap-x-4 rounded-[26px] focus-visible:outline-2 focus-visible:outline-offset-2 max-md:w-full max-md:justify-end"
		>
			<time className="sr-only" dateTime={month}>
				{label}
			</time>
			<MonthStepper
				label={label[0].toUpperCase() + label.slice(1)}
				previous={month === "1000-01" ? null : adjacent(-1)}
				next={month === "9999-12" ? null : adjacent(1)}
			/>
			{month !== current && (
				<Link
					href="/statements"
					scroll={false}
					// The shortcut disappears on arrival. Keep keyboard focus on the month controls.
					onNavigate={() => nav.current?.focus({ preventScroll: true })}
					className="inline-flex min-h-11 items-center text-[.9375rem] font-bold hover:underline"
				>
					Mes actual
				</Link>
			)}
		</nav>
	);
}
