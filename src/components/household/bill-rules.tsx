"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Check, ChevronDown, Pencil, Plus } from "lucide-react";
import { Page } from "@/components/layout/page";
import { ChoiceField } from "@/components/ui/choice-field";
import { Disclosure } from "@/components/ui/disclosure";
import { RowList } from "@/components/ui/list-row";
import { formatMoney } from "@/lib/util/format";
import { BillIcon } from "./bill-display";
import { useSubview } from "./use-subview";
import { Field, FieldShell } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { parseClpAmount, CLP_INPUT_ERROR } from "@/lib/util/clp-input";
import { apiRequest } from "@/lib/api/client";
import { BillRuleInput, type BillRule, type BillInbox } from "@/lib/types/household-bills";
import type { ExpenseKind } from "@/lib/types/expense-kind";
import type { HouseholdInformationItem } from "@/lib/types/household-information";

export interface RuleSettings {
	providers: Pick<HouseholdInformationItem, "id" | "title" | "providerName">[];
	kinds: ExpenseKind[];
}

/** Keep the native picker and let its selected label wrap at narrow widths. */
function RuleSelect({
	id,
	name,
	label,
	options,
	initial = "",
}: {
	id: string;
	name: string;
	label: string;
	options: { value: string; label: string }[];
	initial?: string;
}) {
	const [chosen, setChosen] = useState(initial);
	const current = options.find((option) => option.value === chosen) ?? options[0];
	return (
		<FieldShell id={id} label={label}>
			<span
				aria-hidden
				className="flex min-h-[26px] min-w-0 items-center justify-between gap-2 text-base leading-[1.3] font-[650]"
			>
				<span className="min-w-0">{current.label}</span>
				<ChevronDown size={17} className="shrink-0" />
			</span>
			<select
				id={id}
				name={name}
				value={current.value}
				onChange={(event) => setChosen(event.target.value)}
				className="absolute inset-0 size-full cursor-pointer text-base opacity-0"
			>
				{options.map((option) => (
					<option key={option.value} value={option.value}>
						{option.label}
					</option>
				))}
			</select>
		</FieldShell>
	);
}

const intervals = Array.from({ length: 60 }, (_, index) => ({
	value: String(index + 1),
	label: index === 0 ? "Todos los meses" : `Cada ${index + 1} meses`,
}));

function EstimatedAmount({ initial }: { initial?: number }) {
	const [amount, setAmount] = useState(initial ?? null);
	const [raw, setRaw] = useState<string>();
	return (
		<MoneyInput
			id="amount"
			name="amount"
			label="Monto estimado (opcional)"
			className="text-left"
			value={amount}
			unreadable={raw}
			error={raw ? CLP_INPUT_ERROR : undefined}
			onValueChange={(value, text) => {
				setAmount(value);
				setRaw(text);
			}}
		/>
	);
}

export function BillRules({
	inbox,
	viewerId,
	names,
	settings,
	saved,
	close,
}: {
	inbox: BillInbox;
	viewerId: string;
	/** Labels that tell namesakes apart. */
	names: ReadonlyMap<string, string>;
	settings: RuleSettings;
	saved: (message: string) => void;
	close: () => void;
}) {
	const [selection, setSelection] = useState<BillRule | "new" | null>(
		inbox.rules.length ? null : "new",
	);
	const [newId] = useState(() => crypto.randomUUID());
	const router = useRouter();
	useEffect(() => {
		// A provider may have just been added in the directory tab. Keep the draft intact.
		const refresh = () => router.refresh();
		window.addEventListener("focus", refresh);
		return () => window.removeEventListener("focus", refresh);
	}, [router]);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	function back() {
		if (busy) return;
		if (selection && inbox.rules.length) {
			setError("");
			setSelection(null);
		} else close();
	}
	const remember = useSubview(Boolean(selection), back);
	useEffect(() => {
		if (selection) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") close();
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [selection, close]);
	const [generation, setGeneration] = useState(0);
	// The form keeps the version it was opened with, and saves compare its `updatedAt`.
	const rule = selection === "new" ? null : selection;
	const latest = rule && (inbox.rules.find((r) => r.id === rule.id) ?? null);
	const changed = rule !== null && latest?.updatedAt !== rule.updatedAt;
	useEffect(() => {
		// The recovery button leaves with the old version. Continue at the top of the form.
		if (generation) document.getElementById("label")?.focus();
	}, [generation]);
	function reload() {
		setSelection(latest);
		setError("");
		setGeneration((n) => n + 1);
	}
	const members = inbox.participants.filter((p) => p.active);
	const people = members.map((m) => ({ value: m.id, label: names.get(m.id)! }));
	const inactive =
		rule &&
		[...rule.participantIds, rule.responsibleId, rule.paidByParticipantId].some(
			(id) => id && !members.some((m) => m.id === id),
		);
	const archived = rule?.providerId && !settings.providers.some((p) => p.id === rule.providerId);
	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (changed) {
			event.currentTarget.querySelector<HTMLButtonElement>("[data-rule-recover]")?.focus();
			return;
		}
		const data = new FormData(event.currentTarget);
		const value = (name: string) => String(data.get(name) ?? "").trim() || undefined;
		const label = value("label");
		if (!label) {
			document.getElementById("label")?.focus();
			return setError("Escribe el nombre de la cuenta.");
		}
		const amount = value("amount");
		const expectedAmountMinor = amount ? parseClpAmount(amount) : undefined;
		if (expectedAmountMinor === null) {
			document.getElementById("amount")?.focus();
			return;
		}
		const kindId = value("kindId");
		const merchantName = value("merchantName");
		const participantIds = data.getAll("participantIds");
		if (!participantIds.length) {
			event.currentTarget.querySelector<HTMLInputElement>('[name="participantIds"]')?.focus();
			return setError("Elige al menos un integrante para la división.");
		}
		const result = BillRuleInput.safeParse({
			id: rule?.id ?? newId,
			updatedAt: rule?.updatedAt ?? null,
			label,
			providerId: value("providerId"),
			responsibleId: value("responsibleId"),
			participantIds,
			startMonth: value("startMonth"),
			endMonth: value("endMonth"),
			intervalMonths: Number(value("intervalMonths")),
			dueDay: Number(value("dueDay")) || undefined,
			expectedAmountMinor,
			enabled: data.has("enabled"),
			kindId,
			merchantName,
			paidByParticipantId: value("paidByParticipantId"),
			expenseName: value("expenseName") ?? (!kindId && !merchantName ? label : undefined),
		});
		if (!result.success) return setError(result.error.issues[0].message);
		setBusy(true);
		const response = await apiRequest("/api/household-bills/rules", {
			method: "PUT",
			body: JSON.stringify(result.data),
		});
		if (response.err) {
			setBusy(false);
			setError(response.val.message);
			// Bring in the other change, so the form can offer its current version.
			if (response.val.httpStatus === 409) router.refresh();
			return;
		}
		saved(result.data.enabled ? "Regla guardada." : "Regla pausada.");
	}
	if (!selection)
		return (
			<Page
				title="Reglas de cuentas"
				back={{ label: "Volver", onClick: close }}
				description="Qué cuentas llegan, cuándo y a quién le toca pagarlas."
				actions={
					<Button
						id="new-rule"
						className="max-md:w-full"
						onClick={() => {
							remember("new-rule");
							setSelection("new");
						}}
					>
						<Plus size={18} aria-hidden />
						Crear regla
					</Button>
				}
			>
				<RowList>
					{inbox.rules.map((r) => (
						<li
							key={r.id}
							className="flex min-w-0 flex-wrap items-center gap-3 px-1 py-3.5 md:px-3"
						>
							<BillIcon iconKey={settings.kinds.find((k) => k.id === r.kindId)?.iconKey} />
							<div className="min-w-0 flex-1 max-[360px]:basis-1/2">
								<h2 className="font-bold">{r.label}</h2>
								<p className="text-ink-muted text-sm">
									{r.intervalMonths === 1 ? "Mensual" : "Cada " + r.intervalMonths + " meses"}
									{r.dueDay ? " · día " + r.dueDay : ""}
									{!r.enabled
										? " · Pausada"
										: r.responsibleId === viewerId
											? " · Te toca a ti"
											: r.responsibleId
												? " · Le toca a " + (names.get(r.responsibleId) ?? "alguien que salió")
												: ""}
								</p>
							</div>
							{r.expectedAmountMinor != null && (
								<div className="ml-auto text-right tabular-nums">
									<strong>{formatMoney(r.expectedAmountMinor)}</strong>
									<p className="text-ink-muted text-sm">Estimado</p>
								</div>
							)}
							<Button
								id={"edit-" + r.id}
								size="sm"
								className="size-11 p-0"
								variant="ghost"
								aria-label={"Editar " + r.label}
								onClick={() => {
									remember("edit-" + r.id);
									setSelection(r);
								}}
							>
								<Pencil size={19} aria-hidden />
							</Button>
						</li>
					))}
				</RowList>
			</Page>
		);
	const title = rule ? "Editar regla" : "Crear regla";
	return (
		<Page title={title} width={680} back={{ label: "Volver", onClick: back }}>
			<form aria-label={title} onSubmit={submit}>
				<fieldset className="grid min-w-0 gap-3" disabled={busy} key={generation}>
					{inactive && (
						<p className="text-pending-strong text-sm">
							Alguien salió de la casa. Revisa el responsable y la división antes de guardar.
						</p>
					)}
					{archived && (
						<p className="text-pending-strong text-sm">
							El dato de Casa se archivó. Puedes elegir otro proveedor.
						</p>
					)}
					<Field
						id="label"
						name="label"
						label="Nombre de la cuenta"
						required
						maxLength={120}
						placeholder="Ej. Agua"
						defaultValue={rule?.label}
					/>
					<div className="grid min-w-0 gap-1">
						<RuleSelect
							id="provider"
							name="providerId"
							label="Proveedor"
							initial={rule?.providerId}
							options={[
								{ value: "", label: "Sin proveedor asociado" },
								...settings.providers.map((p) => ({
									value: p.id,
									label: p.title + (p.providerName ? " · " + p.providerName : ""),
								})),
							]}
						/>
						<Link
							href="/household/information"
							className="text-accent-strong inline-flex min-h-11 items-center text-sm underline underline-offset-4"
							target="_blank"
							rel="noopener"
						>
							Administrar proveedores en otra pestaña
						</Link>
					</div>
					<div className="grid min-w-0 gap-3 min-[380px]:grid-cols-2">
						<EstimatedAmount initial={rule?.expectedAmountMinor} />
						<Field
							label="Día de vencimiento"
							id="dueDay"
							name="dueDay"
							type="number"
							inputMode="numeric"
							min={1}
							max={31}
							defaultValue={rule?.dueDay}
							placeholder="1 a 31"
						/>
						<RuleSelect
							id="intervalMonths"
							name="intervalMonths"
							label="Cada cuánto"
							options={intervals}
							initial={String(rule?.intervalMonths ?? 1)}
						/>
						<RuleSelect
							id="responsible"
							name="responsibleId"
							label="Responsable"
							initial={rule?.responsibleId}
							options={[{ value: "", label: "Sin asignar" }, ...people]}
						/>
					</div>
					<div className="grid min-w-0 gap-3 min-[520px]:grid-cols-2">
						<Field
							label="Desde"
							id="startMonth"
							name="startMonth"
							required
							type="month"
							defaultValue={rule?.startMonth ?? inbox.month}
							min="1000-01"
							max="9999-12"
						/>
						<Field
							label="Hasta (opcional)"
							id="endMonth"
							name="endMonth"
							type="month"
							defaultValue={rule?.endMonth}
							min="1000-01"
							max="9999-12"
						/>
					</div>
					<fieldset className="min-w-0">
						<legend className="mt-4 mb-2 font-bold">¿Entre quiénes se divide?</legend>
						{rule && inbox.divisions[rule.id] && (
							<p className="text-ink-muted mt-1 text-sm [overflow-wrap:anywhere]">
								Esta cuenta usa la división guardada «{inbox.divisions[rule.id]}» de Ajustes. Las
								partes iguales se usan solo si esa división deja de aplicarse a la regla.
							</p>
						)}
						<div className="flex flex-wrap gap-1.5">
							{members.map((m) => (
								<label
									key={m.id}
									className="border-control has-checked:border-ink has-checked:bg-blush hover:bg-paper-strong has-focus-visible:outline-danger inline-flex min-h-11 min-w-0 cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-[.9375rem] font-bold has-focus-visible:outline-3 has-focus-visible:outline-offset-3"
								>
									<input
										className="peer sr-only"
										type="checkbox"
										name="participantIds"
										value={m.id}
										defaultChecked={!rule || rule.participantIds.includes(m.id)}
									/>
									<Check className="invisible peer-checked:visible" size={17} aria-hidden />
									{names.get(m.id)}
								</label>
							))}
						</div>
						{!(rule && inbox.divisions[rule.id]) && (
							<p className="text-ink-muted mt-2 text-sm">
								En partes iguales. Podrás cambiarlo en cada gasto.
							</p>
						)}
					</fieldset>
					<Disclosure className="mt-4" summary="Cómo reconocer el gasto" open>
						<div className="grid min-w-0 gap-3 pb-4 min-[380px]:grid-cols-2">
							<p className="text-ink-muted col-span-full text-sm">
								Si dejas estos campos en blanco, buscaremos por el nombre de la cuenta. Tú eliges
								qué gasto vincular.
							</p>
							<Field
								label="Nombre del gasto"
								id="expenseName"
								name="expenseName"
								maxLength={150}
								defaultValue={rule?.expenseName}
							/>
							<Field
								label="Comercio"
								id="merchantName"
								name="merchantName"
								maxLength={150}
								defaultValue={rule?.merchantName}
							/>
							<RuleSelect
								id="kindId"
								name="kindId"
								label="Categoría"
								initial={rule?.kindId}
								options={[
									{ value: "", label: "Todas" },
									...settings.kinds.map((k) => ({ value: k.id, label: k.name })),
								]}
							/>
							<RuleSelect
								id="paidBy"
								name="paidByParticipantId"
								label="Quién pagó el gasto"
								initial={rule?.paidByParticipantId}
								options={[{ value: "", label: "Cualquier integrante" }, ...people]}
							/>
						</div>
					</Disclosure>
					<ChoiceField
						type="switch"
						id="enabled"
						name="enabled"
						className="border-line border-y py-3.5"
						defaultChecked={rule?.enabled ?? true}
						label="Regla activa"
						hint="Los cambios valen para los meses sin movimientos. Se conservan las cuentas que ya gestionaste."
					/>
					<div className="grid min-h-5 text-sm">
						<p role="status" className="text-pending-strong">
							{changed
								? "Alguien cambió esta regla. Lo que no guardaste no se aplicará a la versión nueva."
								: ""}
						</p>
						<p role="alert" className="text-danger">
							{error}
						</p>
						{changed && (
							<Button
								variant="secondary"
								className="mt-2 justify-self-start"
								onClick={reload}
								data-rule-recover
							>
								{latest ? "Ver la versión actual" : "Volver a las reglas"}
							</Button>
						)}
					</div>
					<div className="flex flex-wrap gap-3">
						<Button type="submit" loading={busy} loadingLabel="Guardando…">
							<Check size={18} aria-hidden />
							Guardar regla
						</Button>
						<Button variant="secondary" onClick={back}>
							Cancelar
						</Button>
					</div>
				</fieldset>
			</form>
		</Page>
	);
}
