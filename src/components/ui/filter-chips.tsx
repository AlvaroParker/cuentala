"use client";

import type { ChoiceProps } from "@/components/ui/segmented-control";
import { cn } from "@/lib/util/cn";

export function FilterChips<T extends string>({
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
			className={cn("flex min-w-0 flex-wrap gap-1.5", className)}
		>
			{options.map((option) => (
				<button
					type="button"
					aria-pressed={value === option.value}
					className="bg-paper-strong hover:bg-blush aria-pressed:bg-ink aria-pressed:text-surface disabled:not-aria-pressed:text-ink-muted inline-flex min-h-11 max-w-full min-w-11 items-center gap-[7px] rounded-full px-[15px] py-2 text-[.9375rem] font-bold [overflow-wrap:anywhere] active:scale-[.98] md:px-[18px]"
					key={option.value}
					disabled={option.disabled}
					onClick={() => onChange(option.value)}
				>
					{option.label}
					{option.count != null && <span className="font-medium tabular-nums">{option.count}</span>}
				</button>
			))}
		</div>
	);
}
