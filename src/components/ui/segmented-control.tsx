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
	name,
	className,
}: ChoiceProps<T> & {
	columns?: 2 | 3 | 4;
	/** Use native radio navigation for a form field. */ name?: string;
}) {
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
			{options.map((option) =>
				name ? (
					<label
						key={option.value}
						className="hover:bg-blush has-checked:bg-ink has-checked:text-surface has-disabled:text-ink-muted has-focus-visible:outline-danger has-disabled:not-has-checked:bg-paper-strong relative flex min-h-11 min-w-0 cursor-pointer items-center justify-center rounded-full px-2 py-1.5 text-center text-[.9375rem] font-bold [overflow-wrap:anywhere] transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-disabled:cursor-not-allowed"
					>
						<input
							type="radio"
							name={name}
							value={option.value}
							checked={value === option.value}
							disabled={option.disabled}
							onChange={() => onChange(option.value)}
							className="absolute inset-0 size-full cursor-[inherit] opacity-0"
						/>
						{option.label}
					</label>
				) : (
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
				),
			)}
		</div>
	);
}
