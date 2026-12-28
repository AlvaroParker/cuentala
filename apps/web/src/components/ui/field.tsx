import type { ComponentProps, ReactNode } from "react";
import { cn } from "@cuentala/ui/cn";

interface FieldProps {
	id: string;
	label: string;
	error?: string;
	hint?: string;
}

export function fieldDescription({ id, error, hint }: FieldProps, describedBy?: string) {
	return (
		[error ? `${id}-message` : hint && `${id}-hint`, describedBy].filter(Boolean).join(" ") ||
		undefined
	);
}

export function FieldShell({
	children,
	error,
	hint,
	id,
	label,
	large,
}: FieldProps & { children: ReactNode; large?: boolean }) {
	return (
		<div className="grid max-w-full min-w-0 content-start gap-1.5 text-sm [overflow-wrap:anywhere]">
			<div
				className={cn(
					"field border-control bg-surface hover:border-ink has-disabled:bg-paper-strong relative grid min-w-0 gap-0.5 border transition-colors",
					large ? "rounded-2xl px-[18px] pt-3.5 pb-3" : "rounded-xl px-3.5 py-[9px]",
				)}
			>
				<div className="text-ink-muted leading-[1.3] font-semibold">
					<label htmlFor={id} className="after:absolute after:inset-0">
						<span className={error ? "sr-only" : undefined}>{label}</span>
					</label>
					<span className="text-danger-strong" id={`${id}-message`} aria-live="polite">
						{error}
					</span>
				</div>
				{children}
			</div>
			{hint && (
				<span className="text-ink-muted pr-0.5 pl-[15px] leading-[1.4]" id={`${id}-hint`}>
					{hint}
				</span>
			)}
		</div>
	);
}

const control =
	"relative min-h-[26px] w-full min-w-0 max-w-full bg-transparent py-0.5 text-[1.0625rem] leading-[1.3] font-[650] text-ink";

export function Field({
	id,
	label,
	hint,
	error,
	className,
	"aria-describedby": describedBy,
	...props
}: FieldProps & ComponentProps<"input">) {
	return (
		<FieldShell id={id} label={label} hint={hint} error={error}>
			<input
				{...props}
				id={id}
				aria-invalid={Boolean(error) || props["aria-invalid"] || false}
				aria-describedby={fieldDescription({ id, label, hint, error }, describedBy)}
				className={cn(control, className)}
			/>
		</FieldShell>
	);
}

export function SelectField({
	id,
	label,
	hint,
	error,
	className,
	"aria-describedby": describedBy,
	...props
}: FieldProps & ComponentProps<"select">) {
	return (
		<FieldShell id={id} label={label} hint={hint} error={error}>
			<select
				{...props}
				id={id}
				aria-invalid={Boolean(error) || props["aria-invalid"] || false}
				aria-describedby={fieldDescription({ id, label, hint, error }, describedBy)}
				className={cn(control, "cursor-pointer text-base", className)}
			/>
		</FieldShell>
	);
}

export function TextareaField({
	id,
	label,
	hint,
	error,
	className,
	"aria-describedby": describedBy,
	...props
}: FieldProps & ComponentProps<"textarea">) {
	return (
		<FieldShell id={id} label={label} hint={hint} error={error}>
			<textarea
				{...props}
				id={id}
				aria-invalid={Boolean(error) || props["aria-invalid"] || false}
				aria-describedby={fieldDescription({ id, label, hint, error }, describedBy)}
				className={cn(control, "min-h-24 resize-y", className)}
			/>
		</FieldShell>
	);
}
