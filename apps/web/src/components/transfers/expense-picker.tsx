"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import type { LabelPurchase } from "@/components/transfers/purchase-labels";
import { MAX_SELECTED_EXPENSES } from "@/lib/const/transfers";
import type { PayableExpense } from "@/lib/util/allocate-transfer";
import { allocateTransfer } from "@/lib/util/allocate-transfer";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ChoiceField } from "@/components/ui/choice-field";
import { formatMoney } from "@/lib/util/format";

export interface ExpenseChoice {
	mode: "chosen" | "oldest";
	/** Chosen expense IDs, in the order they are paid. */
	order: string[];
}

interface ExpensePickerProps {
	/** Null while there is no valid amount. */
	amountMinor: number | null;
	choice: ExpenseChoice;
	disabled: boolean;
	error?: string;
	/** Oldest first. */
	expenses: PayableExpense[];
	labelOf: LabelPurchase;
	onChange: (choice: ExpenseChoice) => void;
}

const MODES = [
	{
		label: "Los más antiguos primero",
		value: "oldest",
	},
	{
		label: "Elegir gastos",
		value: "chosen",
	},
] as const;

/** Chooses what a transfer pays: the oldest expenses, or some of them in a given order. */
export function ExpensePicker({
	amountMinor,
	choice,
	disabled,
	error,
	expenses,
	labelOf,
	onChange,
}: ExpensePickerProps) {
	const [announcement, setAnnouncement] = useState("");
	const moved = useRef<Element | null>(null);
	const { mode } = choice;
	const byId = new Map(expenses.map((expense) => [expense.expenseId, expense]));
	const chosen = choice.order.flatMap((id) => byId.get(id) ?? []);
	/** Without the ones that are no longer owed, which cannot be seen or removed from the list. */
	const order = chosen.map(({ expenseId }) => expenseId);
	const missing = mode === "chosen" ? choice.order.length - order.length : 0;
	const chosenTotal = chosen.reduce((sum, { remainingMinor }) => sum + remainingMinor, 0);
	const paid = new Map(
		(amountMinor === null
			? []
			: (allocateTransfer(chosen, Math.min(amountMinor, chosenTotal)) ?? [])
		).map((line) => [line.expenseId, line]),
	);

	// The focus follows an expense to its new place, but the page does not scroll with it.
	useEffect(() => {
		moved.current?.scrollIntoView({ block: "nearest" });
		moved.current = null;
	}, [choice]);

	function toggle(id: string) {
		onChange({
			mode,
			order: order.includes(id) ? order.filter((current) => current !== id) : [...order, id],
		});
	}

	function move(event: MouseEvent<HTMLButtonElement>, index: number, step: -1 | 1) {
		const target = index + step;
		if (disabled || target < 0 || target >= chosen.length) return;
		const next = [...order];
		[next[index], next[target]] = [next[target], next[index]];
		// A key press has no click count. After a tap, scrolling would move the list under the finger.
		if (event.detail === 0) moved.current = event.currentTarget.closest("li");
		onChange({ mode, order: next });
		const { label } = labelOf(chosen[index]);
		setAnnouncement(`${label}, ahora ${target + 1} de ${chosen.length}.`);
	}

	return (
		<fieldset
			aria-describedby={error ? "transfer-expenses-error" : undefined}
			className="grid min-w-0 gap-3"
			disabled={disabled}
			id="transfer-expenses"
			tabIndex={-1}
		>
			<legend className="mb-2 text-[1.0625rem] font-bold">¿Qué gastos paga?</legend>
			<SegmentedControl
				label="Orden del pago"
				value={mode}
				onChange={(value) => onChange({ mode: value, order })}
				options={MODES}
			/>
			{mode === "chosen" ? (
				<>
					<ul
						aria-label="Gastos pendientes"
						className="border-line divide-line max-h-96 divide-y overflow-y-auto overscroll-contain border-y"
						tabIndex={0}
					>
						{expenses.map((expense) => {
							const { expenseId, remainingMinor } = expense;
							const position = order.indexOf(expenseId);
							return (
								<li key={expenseId}>
									<ChoiceField
										id={`pay-${expenseId}`}
										label={labelOf(expense).label}
										hint={`${labelOf(expense).label === expense.name ? labelOf(expense).detail + " · " : ""}Debes ${formatMoney(remainingMinor)}`}
										className="items-center px-1"
										checked={position >= 0}
										disabled={position < 0 && order.length >= MAX_SELECTED_EXPENSES}
										onChange={() => toggle(expenseId)}
									/>
								</li>
							);
						})}
					</ul>
					{order.length >= MAX_SELECTED_EXPENSES ? (
						<p className="text-ink-muted text-sm">
							Puedes elegir hasta {MAX_SELECTED_EXPENSES} gastos por transferencia.
						</p>
					) : null}
				</>
			) : null}

			{/* Below the list, so choosing an expense never moves the one under the finger. */}
			{mode === "chosen" && chosen.length ? (
				<div className="min-w-0">
					<div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
						<h3 className="text-sm font-medium" id="transfer-order">
							{chosen.length > 1 ? "Orden en que se pagan" : "Gasto elegido"}
						</h3>
						<p className="text-ink-muted text-sm tabular-nums">Suman {formatMoney(chosenTotal)}</p>
					</div>
					<ol
						aria-labelledby="transfer-order"
						className="border-line divide-line divide-y border-y"
					>
						{chosen.map((expense, index) => {
							const { expenseId } = expense;
							const { label } = labelOf(expense);
							const line = paid.get(expenseId);
							return (
								<li
									// The margin keeps the neighbors in view when the keyboard moves this one.
									className="grid min-h-14 scroll-my-16 grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-2 py-1.5"
									key={expenseId}
								>
									<span aria-hidden className="text-ink-muted text-sm font-semibold tabular-nums">
										{index + 1}
									</span>
									<span className="min-w-0">
										<span className="block text-sm leading-5 font-medium [overflow-wrap:anywhere]">
											{label}
										</span>
										<span className="text-ink-muted block text-sm leading-4 tabular-nums">
											{amountMinor === null
												? "Falta el monto"
												: !line
													? "El monto no alcanza"
													: line.remainingMinor
														? `Paga ${formatMoney(line.amountMinor)}, quedan ${formatMoney(line.remainingMinor)}`
														: `Paga ${formatMoney(line.amountMinor)}, queda al día`}
										</span>
									</span>
									{chosen.length > 1 ? (
										<span className="flex">
											{/* Never disabled, so moving an expense to the end keeps the focus on it. */}
											{([-1, 1] as const).map((step) => {
												const unavailable = step < 0 ? index === 0 : index === chosen.length - 1;
												const Icon = step < 0 ? ChevronUp : ChevronDown;
												return (
													<button
														aria-disabled={unavailable}
														aria-label={`${step < 0 ? "Subir" : "Bajar"} ${label}`}
														className="text-ink-muted hover:bg-ink/6 hover:text-ink focus-visible:outline-ink grid size-11 place-items-center rounded-full transition focus-visible:outline-2 focus-visible:-outline-offset-2 aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:bg-transparent"
														key={step}
														onClick={(event) => move(event, index, step)}
														type="button"
													>
														<Icon aria-hidden size={18} />
													</button>
												);
											})}
										</span>
									) : null}
								</li>
							);
						})}
					</ol>
				</div>
			) : null}
			<p aria-live="polite" className="sr-only">
				{announcement}
			</p>
			{error ? (
				<p className="text-danger text-sm" id="transfer-expenses-error" role="alert">
					{error}
				</p>
			) : missing ? (
				<p className="text-pending-strong text-sm" role="status">
					{missing === 1
						? "Uno de los gastos que habías elegido ya no está pendiente. Revisa los que quedan."
						: `${missing} de los gastos que habías elegido ya no están pendientes. Revisa los que quedan.`}
				</p>
			) : null}
		</fieldset>
	);
}
