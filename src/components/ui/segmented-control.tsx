"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/util/cn";

export interface ChoiceProps<T extends string> {
	label: string;
	options: readonly { value: T; label: ReactNode; count?: number; disabled?: boolean }[];
	value: T;
	onChange: (value: T) => void;
	className?: string;
}

export function SegmentedControl<T extends string>({
	label,
	options,
	value,
	onChange,
	columns,
	className,
}: ChoiceProps<T> & { columns?: 2 | 3 | 4 }) {
	return (
		<div
			role="group"
			aria-label={label}
			className={cn(
				"bg-paper-strong grid min-w-0 gap-1 rounded-[26px] p-1",
				!columns && "auto-cols-fr grid-flow-col",
				className,
			)}
			style={columns ? { gridTemplateColumns: `repeat(${columns},minmax(0,1fr))` } : undefined}
		>
			{options.map((option) => (
				<button
					type="button"
					aria-pressed={value === option.value}
					className="hover:bg-blush aria-pressed:bg-ink aria-pressed:text-surface disabled:bg-paper-strong disabled:text-ink-muted min-h-11 min-w-0 rounded-full px-2 py-1.5 text-[.9375rem] font-bold [overflow-wrap:anywhere] active:scale-[.98] md:px-5"
					key={option.value}
					disabled={option.disabled}
					onClick={() => onChange(option.value)}
				>
					{option.label}
				</button>
			))}
		</div>
	);
}
