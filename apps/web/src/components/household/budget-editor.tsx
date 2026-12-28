"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Check } from "lucide-react";
import { MoneyInput } from "@/components/ui/money-input";
import { SelectField } from "@/components/ui/field";
import { apiRequest } from "@/lib/api/client";
import type { BudgetCategory, BudgetReport } from "@/lib/types/monthly-budgets";
import { formatMoney } from "@/lib/util/format";

export function BudgetEditor({
	report,
	monthName,
	initial,
	close,
	saved,
}: {
	report: BudgetReport;
	monthName: string;
	initial: BudgetCategory | "new";
	close: () => void;
	saved: (message: string) => void;
}) {
	const options = report.categories.filter((c) => c.limitMinor === null);
	const [kindId, setKindId] = useState(initial === "new" ? options[0].kindId : initial.kindId);
	const category = initial === "new" ? null : initial;
	const [value, setValue] = useState(category?.limitMinor ?? null);
	const [raw, setRaw] = useState<string>();
	const [error, setError] = useState("");
	const [removing, setRemoving] = useState(false);
	const [busy, setBusy] = useState(false);
	const personal = report.scope === "personal";
	async function submit() {
		if (!removing && value === null) {
			document.getElementById("budget-amount")?.focus();
			return setError(
				raw && /^\d+$/.test(raw)
					? "El máximo es " + formatMoney(Number.MAX_SAFE_INTEGER) + "."
					: "Ingresa un número entero desde $0.",
			);
		}
		setBusy(true);
		const result = await apiRequest("/api/monthly-budgets", {
			method: "PUT",
			body: JSON.stringify({
				scope: report.scope,
				month: report.month,
				kindId,
				revision: category?.revision ?? null,
				amountMinor: removing ? null : value,
			}),
		});
		if (result.err) {
			setError(result.val.message);
			setBusy(false);
			return;
		}
		saved(removing ? "Límite eliminado." : "Límite guardado.");
	}
	return (
		<Dialog
			open
			size="lg"
			title={
				removing ? "¿Quitar este límite?" : category ? "Límite de " + category.name : "Nuevo límite"
			}
			description={
				category && !removing
					? (personal ? "Llevas " : "Llevan ") +
						formatMoney(category.actualMinor) +
						" en " +
						monthName +
						"."
					: (personal ? "Mi parte" : "Toda la casa") + " · " + monthName
			}
			onClose={() => {
				if (!busy) close();
			}}
			actions={
				<>
					<Button
						form="budget-form"
						type="submit"
						loading={busy}
						loadingLabel="Guardando…"
						variant={removing ? "danger" : "primary"}
					>
						{removing ? (
							"Confirmar eliminación"
						) : (
							<>
								<Check size={18} aria-hidden />
								Guardar límite
							</>
						)}
					</Button>
					{removing ? (
						<Button disabled={busy} variant="secondary" onClick={() => setRemoving(false)}>
							Volver
						</Button>
					) : (
						category?.revision && (
							<Button
								className="md:mr-auto"
								disabled={busy}
								variant="text"
								onClick={() => {
									setRemoving(true);
									setError("");
								}}
							>
								Quitar límite
							</Button>
						)
					)}
				</>
			}
		>
			<form
				id="budget-form"
				onSubmit={(event) => {
					event.preventDefault();
					void submit();
				}}
			>
				<fieldset disabled={busy} className="grid min-w-0 gap-4">
					{!category && (
						<SelectField
							id="budget-category"
							label="Categoría"
							value={kindId}
							onChange={(event) => setKindId(event.target.value)}
						>
							{options.map((c) => (
								<option key={c.kindId} value={c.kindId}>
									{c.name}
								</option>
							))}
						</SelectField>
					)}
					{removing ? (
						<p>Se conservarán los gastos y las cuentas de {category?.name}.</p>
					) : (
						<MoneyInput
							id="budget-amount"
							label={personal ? "Tu límite mensual" : "Límite mensual para toda la casa"}
							variant="large"
							aria-invalid={Boolean(error && value === null)}
							aria-errormessage="budget-error"
							value={value}
							unreadable={raw}
							onValueChange={(amount, text) => {
								setValue(amount);
								setRaw(text);
								setError("");
							}}
						/>
					)}
				</fieldset>
				<p id="budget-error" className="text-danger min-h-5 text-sm" role="alert">
					{error}
				</p>
			</form>
		</Dialog>
	);
}
