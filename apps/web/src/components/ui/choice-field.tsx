import { Check } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@cuentala/ui/cn";

interface ChoiceFieldProps extends Omit<ComponentProps<"input">, "type" | "id"> {
	id: string;
	label: string;
	hint?: ReactNode;
	type?: "checkbox" | "radio" | "switch";
}

export function ChoiceField({
	id,
	label,
	hint,
	type = "checkbox",
	className,
	...props
}: ChoiceFieldProps) {
	const toggle = type === "switch";
	return (
		<label
			className={cn(
				"group flex min-h-11 cursor-pointer gap-3 py-[11px] has-disabled:cursor-not-allowed",
				toggle ? "flex-row-reverse items-center" : "items-start",
				className,
			)}
		>
			<span className="relative flex shrink-0">
				<input
					id={id}
					type={type === "radio" ? "radio" : "checkbox"}
					role={toggle ? "switch" : undefined}
					aria-labelledby={`${id}-label`}
					aria-describedby={hint ? `${id}-hint` : undefined}
					className={cn(
						"peer cursor-pointer appearance-none transition-colors disabled:cursor-not-allowed disabled:opacity-60 forced-colors:appearance-auto",
						toggle
							? "bg-control checked:bg-positive h-[30px] w-[50px] rounded-full"
							: "border-control bg-surface group-hover:border-ink checked:border-ink size-[24px] border-[1.5px]",
						type === "checkbox" && "checked:bg-ink rounded-[7px]",
						type === "radio" && "rounded-full checked:border-[7px]",
					)}
					{...props}
				/>
				{type === "checkbox" && (
					<Check
						aria-hidden
						size={16}
						className="text-surface pointer-events-none absolute top-[4px] left-[4px] hidden peer-checked:block forced-colors:invisible"
					/>
				)}
				{toggle && (
					<span
						aria-hidden
						className="bg-surface pointer-events-none absolute top-[3px] left-[3px] size-[24px] rounded-full transition-transform peer-checked:translate-x-[20px] forced-colors:hidden"
					/>
				)}
			</span>
			<span className="min-w-0 flex-1 leading-[1.4] [overflow-wrap:anywhere]">
				<strong id={`${id}-label`}>{label}</strong>
				{hint && (
					<span className="text-ink-muted block text-sm" id={`${id}-hint`}>
						{hint}
					</span>
				)}
			</span>
		</label>
	);
}
