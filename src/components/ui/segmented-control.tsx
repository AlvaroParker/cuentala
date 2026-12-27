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
				"bg-paper-strong min-w-0 gap-1 rounded-[26px] p-1 wrap-break-word",
				// Equal widths while the words fit, and more rows when they do not.
				columns ? "grid" : "flex flex-wrap *:min-w-min *:flex-[1_1_0%]",
				className,
			)}
			style={columns ? { gridTemplateColumns: `repeat(${columns},minmax(0,1fr))` } : undefined}
		>
			{options.map((option) =>
				name ? (
					<label
						key={option.value}
						className="hover:bg-blush has-checked:bg-ink has-checked:text-surface has-disabled:not-has-checked:text-ink-muted has-focus-visible:outline-danger has-disabled:not-has-checked:bg-paper-strong relative flex min-h-11 cursor-pointer items-center justify-center rounded-full px-2 py-1.5 text-center text-[.9375rem] font-bold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-disabled:cursor-not-allowed"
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
						className="hover:bg-blush aria-pressed:bg-ink aria-pressed:text-surface disabled:not-aria-pressed:bg-paper-strong disabled:not-aria-pressed:text-ink-muted min-h-11 rounded-full px-2 py-1.5 text-[.9375rem] font-bold active:scale-[.98] md:px-5"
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
