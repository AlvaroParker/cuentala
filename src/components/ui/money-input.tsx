"use client";

import { type InputHTMLAttributes, useId, useLayoutEffect, useRef, useState } from "react";
import { fieldDescription, FieldShell } from "@/components/ui/field";
import { cn } from "@/lib/util/cn";
import { parseClpAmount } from "@/lib/util/clp-input";

interface MoneyInputProps extends Omit<
	InputHTMLAttributes<HTMLInputElement>,
	"onChange" | "prefix" | "type" | "value"
> {
	/** Subtracts: a minus written before the amount only repeats what the field already says. */
	discount?: boolean;
	label?: string;
	error?: string;
	hint?: string;
	variant?: "default" | "large";
	/** `unreadable` is what was written when it is not a whole amount in pesos. */
	onValueChange: (value: number | null, unreadable?: string) => void;
	/** Text kept from before that is not an amount. It is shown exactly as it was written. */
	unreadable?: string;
	value: number | null;
}

const thousands = new Intl.NumberFormat("es-CL");

/**
 * Whole pesos. Reads `$1.290` or `1290`, and groups the digits once the person leaves the field.
 * Anything else stays as written, because dropping its punctuation would make up another amount.
 */
export function MoneyInput({
	className,
	discount = false,
	label,
	error,
	hint,
	variant = "default",
	id,
	"aria-describedby": describedBy,
	onBlur,
	onFocus,
	onValueChange,
	unreadable,
	value,
	...props
}: MoneyInputProps) {
	const input = useRef<HTMLInputElement>(null);
	const generatedId = useId();
	const inputId = id ?? generatedId;
	const large = variant === "large";
	/** What is being typed. It stays verbatim until the person leaves the field. */
	const [typed, setTyped] = useState<string | null>(null);
	const editing = typed !== null;
	const prefix = discount ? (value || unreadable ? "−" : null) : "$";

	// Reaching the field by keyboard selects the amount, so typing replaces it.
	useLayoutEffect(() => {
		if (editing) input.current?.select();
	}, [editing]);

	const control = (
		<span
			className={cn(
				"relative block min-w-0",
				large &&
					"font-display flex items-baseline text-[2.625rem] leading-[1.15] md:text-[3.125rem]",
			)}
		>
			{prefix ? (
				<span
					aria-hidden
					className={cn(
						"pointer-events-none",
						large
							? value === null && "text-ink-muted"
							: "text-ink-faint absolute inset-y-0 left-2.5 flex items-center text-sm",
					)}
				>
					{prefix}
				</span>
			) : null}
			<input
				autoComplete="off"
				aria-describedby={
					label ? fieldDescription({ id: inputId, label, error, hint }, describedBy) : describedBy
				}
				aria-invalid={Boolean(error)}
				id={inputId}
				placeholder={large ? "0" : undefined}
				className={cn(
					"w-full min-w-0",
					!label && "border-control bg-surface min-h-11 rounded-xl border px-3",
					large ? "font-display py-0.5 text-left" : "pl-6 text-right tabular-nums",
					className,
				)}
				inputMode="numeric"
				onBlur={(event) => {
					// Switching tabs blurs the window while this input stays active.
					// Keep the text, selection and unfinished edit until focus moves.
					if (event.currentTarget.ownerDocument.activeElement === event.currentTarget) return;
					setTyped(null);
					onBlur?.(event);
				}}
				onChange={(event) => {
					const text = event.target.value;
					setTyped(text);
					if (!text.trim()) return onValueChange(null);
					const amount = discount ? text.replace(/^\s*[-−–]/, "") : text;
					const pesos = amount.trim() ? parseClpAmount(amount) : null;
					onValueChange(pesos, pesos === null ? text : undefined);
				}}
				onFocus={(event) => {
					if (editing) return;
					setTyped(unreadable ?? (value === null ? "" : String(value)));
					onFocus?.(event);
				}}
				ref={input}
				type="text"
				value={typed ?? unreadable ?? (value === null ? "" : thousands.format(value))}
				{...props}
			/>
		</span>
	);
	return label ? (
		<FieldShell id={inputId} label={label} error={error} hint={hint} large={large}>
			{control}
		</FieldShell>
	) : (
		control
	);
}
