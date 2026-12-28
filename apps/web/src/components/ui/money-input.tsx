"use client";

import {
	type InputHTMLAttributes,
	useEffectEvent,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { fieldDescription, FieldShell } from "@/components/ui/field";
import { cn } from "@cuentala/ui/cn";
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
	/** Group bare digits while typing. Pasted or hand-written punctuation still goes to the parser. */
	groupDigits?: boolean;
	/** `unreadable` is what was written when it is not a whole amount in pesos. */
	onValueChange: (value: number | null, unreadable?: string) => void;
	/** Text kept from before that is not an amount. It is shown exactly as it was written. */
	unreadable?: string;
	value: number | null;
}

const thousands = new Intl.NumberFormat("es-CL");

/**
 * Whole pesos. Reads `$1.290` or `1290`, and by default groups digits when leaving the field.
 * Anything else stays as written, because dropping its punctuation would make up another amount.
 */
export function MoneyInput({
	className,
	discount = false,
	label,
	error,
	hint,
	variant = "default",
	groupDigits = false,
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
	const caret = useRef<number | "all" | null>(null);
	const grouped =
		groupDigits && typed !== null && /^[1-9]\d*$/.test(typed) && parseClpAmount(typed) !== null;
	const display = grouped
		? thousands.format(Number(typed))
		: (typed ?? unreadable ?? (value === null ? "" : thousands.format(value)));
	const inline = !large && !!label;
	const prefix = discount ? (value || unreadable ? "−" : null) : "$";
	// Keep the normal line box. Fit the prefix and digits together inside it, counting
	// the narrower thousands separators as half a digit.
	const length = display.length - (display.match(/\./g)?.length ?? 0) / 2 + (prefix ? 1 : 0);
	const fit =
		label && display && value !== null
			? { fontSize: `min(1em, ${(150 / length).toFixed(2)}cqi)` }
			: undefined;

	function readAmount(text: string) {
		if (!text.trim()) return onValueChange(null);
		const amount = discount ? text.replace(/^\s*[-−–]/, "") : text;
		const pesos = amount.trim() ? parseClpAmount(amount) : null;
		onValueChange(pesos, pesos === null ? text : undefined);
	}

	function startEditing() {
		// Select on focus after formatting changes, never on the first keystroke.
		caret.current = "all";
		setTyped(unreadable ?? (value === null ? "" : String(value)));
	}

	// The server-rendered field can already be focused or edited before React attaches.
	const adoptInput = useEffectEvent(() => {
		const field = input.current;
		if (!field) return;
		const focused = field.ownerDocument.activeElement === field;
		if (field.value !== field.defaultValue) {
			if (focused) setTyped(field.value);
			readAmount(field.value);
		} else if (focused) startEditing();
	});
	useLayoutEffect(() => {
		adoptInput();
	}, []);

	useLayoutEffect(() => {
		if (caret.current === null) return;
		if (caret.current === "all") input.current?.select();
		else input.current?.setSelectionRange(caret.current, caret.current);
		caret.current = null;
	});

	const control = (
		<span
			className={cn(
				"relative block min-w-0",
				inline &&
					"text-ink @container flex min-h-[calc(1.3em+0.25rem)] items-center text-[1.0625rem] font-[650] tabular-nums",
				large &&
					"font-display @container flex min-h-[calc(1.15em+0.25rem)] items-center text-[2.625rem] leading-[1.15] md:text-[3.125rem]",
			)}
		>
			{prefix ? (
				<span
					aria-hidden
					style={fit}
					className={cn(
						"pointer-events-none",
						inline
							? "shrink-0"
							: large
								? value === null && "text-ink-muted"
								: label
									? "absolute inset-y-0 left-0 flex items-center text-base font-[650]"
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
					large
						? "font-display py-0.5 text-left"
						: inline
							? "py-0.5 text-left font-[inherit] text-[length:inherit] leading-[1.3]"
							: "pl-6 text-right tabular-nums",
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
					caret.current = null;
					let text = event.target.value;
					const { inputType, data } = event.nativeEvent as InputEvent;
					// Only remove separators we inserted. In particular, never turn a pasted
					// decimal or a partially typed thousands group into another amount.
					if (
						grouped &&
						(inputType?.startsWith("delete") || (inputType === "insertText" && data))
					) {
						const end = event.target.selectionStart ?? text.length;
						const inserted = data ?? "";
						const prefix = text.slice(0, end - inserted.length).replaceAll(".", "");
						text = prefix + inserted + text.slice(end).replaceAll(".", "");
						const before = prefix.length + inserted.length;
						const parsed = parseClpAmount(text);
						if (parsed && /^[1-9]\d*$/.test(text)) {
							const next = thousands.format(parsed);
							let position = 0;
							for (let digits = 0; digits < before && position < next.length; position++) {
								if (next[position] !== ".") digits++;
							}
							caret.current = position;
						} else {
							caret.current = before;
						}
					}
					setTyped(text);
					readAmount(text);
				}}
				onFocus={(event) => {
					if (editing) return;
					startEditing();
					onFocus?.(event);
				}}
				ref={input}
				style={fit}
				type="text"
				value={display}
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
