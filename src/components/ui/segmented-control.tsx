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
	className,
}: ChoiceProps<T>) {
	return (
		<div
			role="group"
			aria-label={label}
			className={cn("bg-paper-strong flex min-w-0 flex-wrap gap-1 rounded-[26px] p-1", className)}
		>
			{options.map((option) => (
				<button
					type="button"
					aria-pressed={value === option.value}
					className="hover:bg-blush aria-pressed:bg-ink aria-pressed:text-surface disabled:text-ink-muted min-h-11 min-w-11 flex-1 rounded-full px-5 py-1.5 text-[.9375rem] font-bold [overflow-wrap:anywhere] active:scale-[.98]"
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
