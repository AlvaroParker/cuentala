"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { BRAND } from "@/lib/const/brand";
import { LeavePrompt } from "@/components/departures/leave-prompt";
import { debtSentence, ErrorMessage, nameOf, type Names } from "@/components/departures/parts";
import type { DialogGuard } from "@/components/departures/use-dialog-guard";
import { Button } from "@/components/ui/button";
import { ChoiceField } from "@/components/ui/choice-field";
import { SplitBar } from "@/components/ui/split-bar";
import { Field, FieldShell, fieldDescription, SelectField } from "@/components/ui/field";
import type { AccountPerson, DepartureCharge } from "@/lib/types/departure";
import type { DepartureBill } from "@/lib/types/household-bills";
import { parseClpAmount } from "@/lib/util/clp-amount";
import {
	billPeriodProblem,
	type BillProration,
	inclusiveDays,
	prorateBill,
	reimbursement,
	withCreditor,
} from "@/lib/util/departure";
import { shortDate } from "@/components/payments/short-date";
import { formatExpenseDate, formatMoney as money } from "@/lib/util/format";
import { joinNames } from "@/lib/util/departure";

export interface ChargeFormProps {
	bill?: DepartureBill;
	/** The proposal this one corrects, if any. */
	correcting?: DepartureCharge;
	/** Who usually shares the bills. They start selected. */
	defaultOthers: string[];
	departureOn: string;
	error: string | null;
	guard: DialogGuard;
	/** Something happened to the proposal being corrected. `blocked` means it cannot be sent. */
	original: { blocked: boolean; message: string } | null;
	kinds: { id: string; name: string }[];
	names: Names;
	onSend: (draft: object) => void;
	pending: boolean;
	people: AccountPerson[];
}

const radio =
	"border-control checked:border-ink bg-surface size-6 shrink-0 cursor-pointer appearance-none rounded-full border-[1.5px] checked:border-[7px] forced-colors:appearance-auto";
const choice =
	"flex min-h-11 min-w-0 cursor-pointer items-center gap-3 font-bold [overflow-wrap:anywhere]";
const note = "bg-peach rounded-2xl p-4 text-pretty [overflow-wrap:anywhere]";
const row = "flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-1";

function amountText(value: number | null | undefined) {
	return value ? value.toLocaleString("es-CL") : "";
}

function amountProblem(text: string): string | undefined {
	if (parseClpAmount(text)) return;
	if (!text.trim()) return "Escribe el monto en pesos.";
	if (/^[$\s0.]+$/.test(text)) return "Escribe un monto mayor que cero.";
	return "Usa pesos enteros, sin decimales: 31.000.";
}

/** Problems by field id, from top to bottom. */
type Problems = [id: string, problem: string | undefined][];

/** Shows a problem once someone leaves its field or tries to send. Until then they are typing. */
function useProblems(problems: Problems) {
	const [attempted, setAttempted] = useState(false);
	const [visited, setVisited] = useState<Record<string, boolean>>({});
	return {
		/** Moves to the first problem, if there is one. */
		check() {
			const first = problems.find(([, problem]) => problem);
			setAttempted(true);
			if (first) document.getElementById(first[0])?.focus();
			return !first;
		},
		shown: (id: string) =>
			attempted || visited[id]
				? problems.find(([field, problem]) => field === id && problem)?.[1]
				: undefined,
		visit: (id: string) => setVisited((previous) => ({ ...previous, [id]: true })),
	};
}

/**
 * Only the actions stay pinned. The split, consequences and any errors scroll together.
 */
function ChargeShell({
	action,
	blocked,
	children,
	consequence,
	error,
	guard,
	onSubmit,
	onVisit,
	original,
	pending,
	size,
}: Pick<ChargeFormProps, "error" | "guard" | "original" | "pending"> & {
	action: { label: string; pending: string };
	blocked: boolean;
	children: ReactNode;
	consequence: ReactNode;
	onSubmit: () => void;
	onVisit: (id: string) => void;
	size: string;
}) {
	const alert = useRef<HTMLDivElement>(null);
	// The button that sent it was disabled meanwhile, so focus would otherwise be lost.
	useEffect(() => {
		if (error) alert.current?.focus();
	}, [error]);
	return (
		<form
			className={`flex min-h-[320px] min-w-0 flex-col text-sm leading-5 [@media(max-height:30rem)]:h-auto ${size}`}
			noValidate
			onBlur={(event) => onVisit(event.target.id)}
			onSubmit={(event) => {
				event.preventDefault();
				if (!pending && !blocked && !original?.blocked) onSubmit();
			}}
		>
			<div
				className="min-h-0 min-w-0 flex-1 scroll-py-4 overflow-y-auto overscroll-contain pb-4 [overflow-anchor:none] [&_:focus-visible]:-outline-offset-2"
				data-charge-fields
				inert={guard.confirming}
			>
				<fieldset className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4" disabled={pending}>
					{original ? <p className={note}>{original.message}</p> : null}
					{children}
				</fieldset>
				<div aria-live="polite" className="mt-3 grid gap-1 text-pretty [overflow-wrap:anywhere]">
					{consequence}
				</div>
				{error && (
					<div className="mt-3 outline-none" ref={alert} tabIndex={-1}>
						<ErrorMessage>{error}</ErrorMessage>
					</div>
				)}
			</div>
			<div className="border-line-strong shrink-0 border-t pt-3">
				{guard.confirming ? (
					<LeavePrompt guard={guard} />
				) : (
					<div className="flex flex-col gap-2 md:flex-row-reverse">
						<Button
							loading={pending}
							loadingLabel={action.pending}
							disabled={blocked || original?.blocked}
							type="submit"
						>
							{action.label}
						</Button>
						<Button disabled={pending} onClick={guard.dismiss} variant="secondary">
							Cancelar
						</Button>
					</div>
				)}
			</div>
		</form>
	);
}

/** What sending means for whoever sends, and whose answer it still needs. */
function Consent({ accepts, names, parts }: { accepts: string; names: Names; parts: string[] }) {
	const others = parts.filter((id) => id !== names.viewerId);
	return (
		<p className="text-ink-muted text-xs">
			{others.length < parts.length
				? `Al enviar, ${accepts}.`
				: "No tienes parte en esto: al enviar no aceptas nada."}{" "}
			{others.length === 1 ? "Faltará que acepte" : "Faltará que acepten"}{" "}
			{joinNames(others.map((id) => nameOf(names, id)))}. Hasta entonces nadie debe nada.
		</p>
	);
}

/** Explains who cannot answer anymore, instead of dropping them from the form without a word. */
function unableToAgree(correcting: DepartureCharge | undefined, able: Set<string>, names: Names) {
	const missing = (correcting?.parts ?? [])
		.map(({ participantId }) => participantId)
		.filter((id) => !able.has(id) && id !== names.subjectId);
	return missing.length ? (
		<p className={note}>
			{joinNames(missing.map((id) => nameOf(names, id)))} ya no{" "}
			{missing.length === 1 ? "puede" : "pueden"} responder en {BRAND.name} y no{" "}
			{missing.length === 1 ? "está" : "están"} en esta propuesta. Revisa los montos.
		</p>
	) : null;
}

function SubjectUnable({ names }: { names: Names }) {
	return (
		<p className="text-pending-strong font-semibold">
			{nameOf(names, names.subjectId)} no puede responder en {BRAND.name}, así que no se puede
			acordar nada en su nombre.
		</p>
	);
}

export function BillForm({
	bill,
	correcting,
	defaultOthers,
	departureOn,
	error,
	guard,
	kinds,
	names,
	onSend,
	original,
	pending,
	people: everyone,
}: ChargeFormProps) {
	const people = everyone.filter(({ canAgree }) => canAgree);
	const able = new Set(people.map(({ id }) => id));
	const others = people.filter(({ id }) => id !== names.subjectId);
	const subject = nameOf(names, names.subjectId);
	const [label, setLabel] = useState(correcting?.label ?? bill?.label ?? "");
	const [start, setStart] = useState(
		correcting?.periodStart ?? bill?.periodStart ?? `${departureOn.slice(0, 7)}-01`,
	);
	const [end, setEnd] = useState(
		correcting?.periodEnd ??
			bill?.periodEnd ??
			new Date(Date.UTC(Number(departureOn.slice(0, 4)), Number(departureOn.slice(5, 7)), 0))
				.toISOString()
				.slice(0, 10),
	);
	const [hasArrived, setArrived] = useState(true);
	const arrived = bill ? bill.actualAmountMinor !== null : hasArrived;
	/** Keeps the fields as scrolled as they were when a shorter answer removes some of them. */
	const [minHeight, setMinHeight] = useState(0);
	const [typedTotal, setTotal] = useState(amountText(correcting?.totalMinor));
	const total = bill ? amountText(bill.actualAmountMinor) : typedTotal;
	const [chosenCreditor, setCreditorId] = useState(
		correcting?.creditorId ?? bill?.creditorId ?? "",
	);
	const [selected, setSelected] = useState(() => {
		const previous = correcting?.parts.filter(
			({ amountMinor, participantId }) => amountMinor > 0 && participantId !== names.subjectId,
		);
		return previous?.length
			? previous.map(({ participantId }) => participantId)
			: (bill?.others.map(({ id }) => id) ?? defaultOthers);
	});
	const [expenseOn, setExpenseOn] = useState(correcting?.expenseOn ?? bill?.expenseOn ?? "");
	const [kindId, setKindId] = useState(kinds.find(({ id }) => id === bill?.kindId)?.id ?? "");

	// Someone who can no longer answer is not in the list, so they must not be sent either.
	const left =
		bill?.others.filter(
			({ id }) =>
				!able.has(id) && !correcting?.parts.some(({ participantId }) => participantId === id),
		) ?? [];
	const creditorId = able.has(chosenCreditor) ? chosenCreditor : "";
	const totalMinor = parseClpAmount(total);
	// Keeps the order of the list, which decides who takes the pesos left over.
	const othersIds = others.filter(({ id }) => selected.includes(id)).map(({ id }) => id);
	const gone = Boolean(start) && start > departureOn;
	const backwards = start && end ? billPeriodProblem(start, end) : undefined;
	const periodProblem =
		!start || !end
			? "Elige el primer y el último día que cobra."
			: gone
				? `Empieza después de la salida, el ${formatExpenseDate(departureOn)}. No hay días que repartir.`
				: backwards;
	const proration =
		totalMinor && !periodProblem
			? prorateBill({
					departingId: names.subjectId,
					departureOn,
					othersIds,
					periodEnd: end,
					periodStart: start,
					totalMinor,
				})
			: null;
	const parts = proration && creditorId ? withCreditor(proration.parts, creditorId) : [];
	const periodField = !start || gone ? "charge-start" : "charge-end";
	const firstOther = `charge-other-${others[0]?.id}`;
	const problems: Problems = [
		["charge-label", label.trim() ? undefined : "Escribe qué cuenta es."],
		...(arrived ? ([["charge-total", amountProblem(total)]] as Problems) : []),
		[periodField, periodProblem],
		...((arrived
			? [
					["charge-creditor", creditorId ? undefined : "Elige quién la pagó."],
					[firstOther, othersIds.length ? undefined : "Elige al menos a una persona más."],
				]
			: []) as Problems),
	];
	const { check, shown, visit } = useProblems(problems);
	const shownPeriod = shown(periodField);
	const shownOthers = shown(firstOther);
	const period = {
		"aria-describedby": "charge-period-message",
		className: shownPeriod && "border-danger focus:border-danger focus:ring-danger/15",
		type: "date",
	};
	const unable = arrived && !able.has(names.subjectId);

	const totalField = {
		id: "charge-total",
		label: "Total de la cuenta",
		error: shown("charge-total"),
		hint: bill ? "Es el monto de la boleta. Para corregirlo, vuelve a Cuentas del mes." : undefined,
	};
	function answer(next: boolean) {
		return ({ target }: { target: HTMLInputElement }) => {
			const scrolled = target.closest("[data-charge-fields]")?.scrollTop;
			setMinHeight(scrolled ? scrolled + target.form!.clientHeight : 0);
			setArrived(next);
		};
	}

	/** The period and the people are each one answer with several controls. */
	function leave(id: string) {
		if (id === "charge-start" || id === "charge-end") visit(periodField);
		else if (id.startsWith("charge-other-")) visit(firstOther);
		else visit(id);
	}

	function send() {
		if (!check()) return;
		const details = { label, periodEnd: end, periodStart: start };
		// Without a total there is nothing to agree on, so no amount, person or date goes along.
		onSend(
			arrived
				? {
						...details,
						creditorId,
						expenseOn: expenseOn || end,
						kind: "bill",
						...(kindId ? { kindId } : {}),
						othersIds,
						parts,
						totalMinor,
					}
				: { ...details, kind: "expected" },
		);
	}

	return (
		<ChargeShell
			action={
				arrived
					? { label: "Enviar propuesta", pending: "Enviando…" }
					: { label: "Anotar cuenta", pending: "Anotando…" }
			}
			blocked={unable}
			consequence={
				unable ? (
					<SubjectUnable names={names} />
				) : !arrived ? (
					<>
						<p className="font-semibold">Se anota sin monto y sin pagador.</p>
						<p className="text-ink-muted text-xs">
							Nadie acepta ni debe nada. Cuando llegue, agreguen el total para proponer el reparto.
						</p>
					</>
				) : parts.length ? (
					<>
						<Owed creditorId={creditorId} names={names} parts={parts} />
						<Consent
							accepts={acceptsBill(names, parts, creditorId)}
							names={names}
							parts={parts.map(({ participantId }) => participantId)}
						/>
					</>
				) : (
					<p className="text-ink-muted text-xs">
						Es una propuesta: nadie debe nada hasta que acepten todas las personas incluidas.
					</p>
				)
			}
			error={error}
			guard={guard}
			onSubmit={send}
			onVisit={leave}
			original={original}
			pending={pending}
			size="h-[min(46rem,calc(90dvh-9.5rem))] md:h-[min(46rem,calc(90dvh-10rem))]"
		>
			{/* Reduced motion gives everything a tiny transition. The height has to apply at once. */}
			<div
				className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 transition-none"
				style={{ minHeight }}
			>
				{arrived ? unableToAgree(correcting, able, names) : null}
				{!bill ? (
					<fieldset>
						<legend className="mb-2 min-h-6 font-bold">¿Ya llegó la cuenta?</legend>
						<div className="grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-2">
							<label className={choice}>
								<input
									checked={arrived}
									className={radio}
									name="arrived"
									onChange={answer(true)}
									type="radio"
								/>
								Sí, tengo el total
							</label>
							<label className={choice}>
								<input
									checked={!arrived}
									className={radio}
									name="arrived"
									onChange={answer(false)}
									type="radio"
								/>
								Todavía no
							</label>
						</div>
					</fieldset>
				) : null}
				<Field
					autoComplete="off"
					error={shown("charge-label")}
					id="charge-label"
					label="¿Qué cuenta es?"
					maxLength={120}
					onChange={(event) => setLabel(event.target.value)}
					placeholder="Luz de junio"
					value={label}
				/>
				{arrived && (
					<div className="@container">
						<FieldShell {...totalField} large>
							<span className="font-display relative flex min-w-0 items-baseline text-[min(2.625rem,20cqw)] leading-[1.15] md:text-[3.125rem]">
								<span aria-hidden>$</span>
								<input
									id="charge-total"
									aria-describedby={fieldDescription(totalField)}
									aria-invalid={!!totalField.error}
									className="w-0 min-w-0 flex-1"
									autoComplete="off"
									inputMode="numeric"
									onChange={(event) => setTotal(event.target.value)}
									placeholder="0"
									readOnly={!!bill}
									value={total}
								/>
							</span>
						</FieldShell>
					</div>
				)}
				<div className="grid gap-1">
					<div className="grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-3">
						<Field
							{...period}
							aria-invalid={Boolean(shownPeriod)}
							id="charge-start"
							label="Cobra desde"
							onChange={(event) => setStart(event.target.value)}
							value={start}
						/>
						<Field
							{...period}
							aria-invalid={Boolean(shownPeriod)}
							id="charge-end"
							label="Hasta"
							onChange={(event) => setEnd(event.target.value)}
							value={end}
						/>
					</div>
					<p
						className={`min-h-5 text-sm ${shownPeriod ? "text-danger" : "text-ink-muted"}`}
						id="charge-period-message"
					>
						{shownPeriod ??
							(periodProblem
								? "Se cuentan ambos días."
								: `${inclusiveDays(start, end)} días, contando el primero y el último.`)}
						{bill && !correcting ? (
							<span className="text-ink-muted block">
								Proponemos estas fechas por el mes de la cuenta. Cámbialas por las que dice la
								boleta.
							</span>
						) : null}
					</p>
				</div>
				{arrived ? (
					<>
						<SelectField
							error={shown("charge-creditor")}

							id="charge-creditor"
							label="¿Quién la pagó?"
							onChange={(event) => setCreditorId(event.target.value)}
							value={creditorId}
						>
							<option value="">Elige a una persona</option>
							{people.map(({ id }) => (
								<option key={id} value={id}>
									{nameOf(names, id)}
								</option>
							))}
						</SelectField>
						<BillSplit
							creditorId={creditorId}
							departureOn={departureOn}
							names={names}
							problem={periodProblem}
							proration={proration}
							totalMinor={totalMinor}
						/>
						<fieldset aria-describedby="charge-others-message" className="grid gap-2">
							<legend className="font-bold">¿Quién más usó el servicio?</legend>
							<div className="flex flex-wrap gap-x-6">
								{others.map(({ id }) => (
									<ChoiceField
										className="items-center"
										key={id}
										id={`charge-other-${id}`}
										label={nameOf(names, id)}
										checked={selected.includes(id)}
										onChange={({ target }) =>
											setSelected((ids) =>
												target.checked ? [...ids, id] : ids.filter((other) => other !== id),
											)
										}
									/>
								))}
							</div>
							<p
								className={`text-xs ${shownOthers ? "text-danger" : "text-ink-muted"}`}
								id="charge-others-message"
							>
								{shownOthers ??
									(names.subjectId === names.viewerId
										? "Tu parte ya está incluida."
										: `La parte de ${subject} ya está incluida.`)}
							</p>
							{left.length ? (
								<p className="text-pending-strong [overflow-wrap:anywhere]">
									{joinNames(left.map(({ name }) => name))} también{" "}
									{left.length === 1 ? "comparte" : "comparten"} esta cuenta, pero no{" "}
									{left.length === 1 ? "puede" : "pueden"} aceptar en {BRAND.name}. El reparto no{" "}
									{left.length === 1 ? "le" : "les"} cobra.
								</p>
							) : null}
							{bill?.divisionName ? (
								<p className="text-ink-muted [overflow-wrap:anywhere]">
									Aquí no se aplica la división guardada «{bill.divisionName}».
								</p>
							) : null}
						</fieldset>
						<details className="border-line border-t">
							<summary className="text-accent-strong cursor-pointer py-2 font-semibold">
								Fecha{kinds.length ? " y categoría" : ""} del gasto
								<span className="text-ink-muted block font-normal">
									{[
										(expenseOn || end) && shortDate(expenseOn || end),
										kinds.length
											? (kinds.find(({ id }) => id === kindId)?.name ?? "Otros gastos")
											: "",
									]
										.filter(Boolean)
										.join(" · ")}
								</span>
							</summary>
							<div className="grid gap-4 py-2">
								<Field
									hint="Si no eliges otra, usamos el último día que cobra la cuenta."
									id="charge-expense-on"
									label="Fecha del gasto"
									onChange={(event) => setExpenseOn(event.target.value)}
									type="date"
									value={expenseOn}
								/>
								{kinds.length ? (
									<SelectField
										id="charge-kind"
										label="Categoría"
										onChange={(event) => setKindId(event.target.value)}
										value={kindId}
									>
										<option value="">Otros gastos</option>
										{kinds.map(({ id, name }) => (
											<option key={id} value={id}>
												{name}
											</option>
										))}
									</SelectField>
								) : null}
							</div>
						</details>
					</>
				) : null}
			</div>
		</ChargeShell>
	);
}

function acceptsBill(names: Names, parts: BillProration["parts"], creditorId: string): string {
	const own = parts.find(({ participantId }) => participantId === names.viewerId);
	if (own?.participantId === creditorId)
		return `aceptas recibir ${money(reimbursement(parts, creditorId).totalMinor)}`;
	return own?.amountMinor ? `aceptas deber ${money(own.amountMinor)}` : "aceptas este reparto";
}

function Owed({
	creditorId,
	names,
	parts,
}: {
	creditorId: string;
	names: Names;
	parts: BillProration["parts"];
}) {
	return (
		<p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 font-semibold">
			<span className="min-w-0">
				Reembolso para {creditorId === names.viewerId ? "ti" : nameOf(names, creditorId)}
			</span>
			<span className="shrink-0 whitespace-nowrap">
				{money(reimbursement(parts, creditorId).totalMinor)}
			</span>
		</p>
	);
}

/** What each person used, and apart from that, what each one would owe whoever paid. */
function BillSplit({
	creditorId,
	departureOn,
	names,
	problem,
	proration,
	totalMinor,
}: {
	creditorId: string;
	departureOn: string;
	names: Names;
	problem: string | undefined;
	proration: BillProration | null;
	totalMinor: number | null;
}) {
	const box = "min-w-0";
	if (!proration)
		return (
			<section className={box}>
				<h3 className="font-semibold">Consumo de cada persona</h3>
				<p className={`mt-2 ${problem ? "text-danger-strong" : "text-ink-muted"}`}>
					{problem ??
						"Completa el total y quiénes usaron el servicio para ver la parte de cada persona."}
				</p>
			</section>
		);
	const amounts = (parts: BillProration["parts"]) => (
		<ul className="mt-2">
			{parts.map(({ amountMinor, participantId }) => (
				<li className={row} key={participantId}>
					<span className="min-w-0 [overflow-wrap:anywhere]">{nameOf(names, participantId)}</span>
					<strong className="shrink-0 whitespace-nowrap">{money(amountMinor)}</strong>
				</li>
			))}
		</ul>
	);
	const me = creditorId === names.viewerId;
	const { debts } = reimbursement(proration.parts, creditorId);
	const used = proration.parts.find(({ participantId }) => participantId === creditorId);
	const paid = `${me ? "Pagaste" : "Pagó"} ${money(totalMinor ?? 0)}`;
	return (
		<section className={box}>
			<h3 className="font-bold">
				{names.subjectId === names.viewerId
					? "Estuviste"
					: `${nameOf(names, names.subjectId)} estuvo`}{" "}
				{proration.daysPresent} de {proration.daysTotal} días, entre {proration.peopleCount}{" "}
				personas.
			</h3>
			<SplitBar
				className="mt-3"
				parts={proration.parts.map(({ participantId, amountMinor }) => ({
					participantId,
					name: nameOf(names, participantId),
					amountMinor,
				}))}
			/>
			<p className="text-ink-muted mt-2">
				El último día en la casa, el {formatExpenseDate(departureOn)}, también cuenta. El resto se
				divide en partes iguales.
			</p>
			<div className="border-line mt-3 border-t pt-3">
				{creditorId ? (
					<>
						<Owed creditorId={creditorId} names={names} parts={proration.parts} />
						<p className="text-ink-muted mt-1">
							{used
								? `${paid} y ${me ? "te" : "le"} tocan ${money(used.amountMinor)}.`
								: `${paid} y no ${me ? "usaste" : "usó"} el servicio.`}{" "}
							{me ? "Te" : "Le"} {debts.length === 1 ? "deberá" : "deberán"}:
						</p>
						{amounts(debts)}
					</>
				) : (
					<p className="text-ink-muted">Elige quién la pagó para ver quién le deberá a quién.</p>
				)}
			</div>
		</section>
	);
}

export function AdjustmentForm({
	correcting,
	error,
	guard,
	names,
	onSend,
	original,
	pending,
	people,
}: ChargeFormProps) {
	const able = new Set(people.filter(({ canAgree }) => canAgree).map(({ id }) => id));
	const others = people.filter(({ canAgree, id }) => canAgree && id !== names.subjectId);
	const own = names.subjectId === names.viewerId;
	const subject = nameOf(names, names.subjectId);
	const [label, setLabel] = useState(correcting?.label ?? "");
	const [amount, setAmount] = useState(amountText(correcting?.totalMinor));
	const [receives, setReceives] = useState(correcting?.creditorId === names.subjectId);
	const [chosenOther, setOtherId] = useState(
		correcting?.parts.find(({ participantId }) => participantId !== names.subjectId)
			?.participantId ?? (others.length === 1 ? others[0].id : ""),
	);
	// Someone who can no longer answer is not in the list, so they must not be sent either.
	const otherId = able.has(chosenOther) ? chosenOther : "";
	const amountMinor = parseClpAmount(amount);
	const pair = {
		creditorId: receives ? names.subjectId : otherId,
		debtorId: receives ? otherId : names.subjectId,
	};
	const { check, shown, visit } = useProblems([
		["charge-label", label.trim() ? undefined : "Escribe de qué se trata."],
		["charge-other", otherId ? undefined : "Elige a la otra persona."],
		["charge-amount", amountProblem(amount)],
	]);
	const unable = !able.has(names.subjectId);
	return (
		<ChargeShell
			action={{ label: "Enviar propuesta", pending: "Enviando…" }}
			blocked={unable}
			consequence={
				unable ? (
					<SubjectUnable names={names} />
				) : otherId ? (
					<>
						<p className="font-semibold">
							{debtSentence(
								names,
								pair,
								amountMinor ? money(amountMinor) : "el monto que indiques",
								"proposed",
							)}
							.
						</p>
						<Consent
							accepts="aceptas este ajuste"
							names={names}
							parts={[pair.debtorId, pair.creditorId]}
						/>
					</>
				) : (
					<p className="text-ink-muted text-xs">
						Elige a la otra persona para ver quién le deberá a quién.
					</p>
				)
			}
			error={error}
			guard={guard}
			onSubmit={() => {
				if (check()) onSend({ ...pair, amountMinor, kind: "adjustment", label });
			}}
			onVisit={visit}
			original={original}
			pending={pending}
			size="h-[min(37rem,calc(90dvh-10rem))]"
		>
			{unableToAgree(correcting, able, names)}
			<Field
				autoComplete="off"
				error={shown("charge-label")}
				hint="Así aparecerá en la lista."
				id="charge-label"
				label="¿Por qué es el ajuste?"
				maxLength={120}
				onChange={(event) => setLabel(event.target.value)}
				placeholder="Garantía, muebles, una diferencia…"
				value={label}
			/>
			<fieldset>
				<legend className="mb-2 font-medium">¿En qué dirección?</legend>
				<div className="grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-2">
					<label className={choice}>
						<input
							checked={!receives}
							className={radio}
							name="direction"
							onChange={() => setReceives(false)}
							type="radio"
						/>
						<span className="min-w-0 [overflow-wrap:anywhere]">
							{own ? "Yo pago" : `${subject} paga`}
						</span>
					</label>
					<label className={choice}>
						<input
							checked={receives}
							className={radio}
							name="direction"
							onChange={() => setReceives(true)}
							type="radio"
						/>
						<span className="min-w-0 [overflow-wrap:anywhere]">
							{own ? "Me pagan" : `${subject} recibe`}
						</span>
					</label>
				</div>
			</fieldset>
			<SelectField
				error={shown("charge-other")}
				hint="Tiene que aceptar el ajuste."
				id="charge-other"
				label={receives ? "¿Quién paga?" : "¿Quién recibe?"}
				onChange={(event) => setOtherId(event.target.value)}
				value={otherId}
			>
				<option value="">Elige a una persona</option>
				{others.map(({ id }) => (
					<option key={id} value={id}>
						{nameOf(names, id)}
					</option>
				))}
			</SelectField>
			<Field
				autoComplete="off"
				error={shown("charge-amount")}
				hint="En pesos enteros. No compensa otras deudas."
				id="charge-amount"
				inputMode="numeric"
				label="Monto"
				onChange={(event) => setAmount(event.target.value)}
				placeholder="15.000"
				value={amount}
			/>
		</ChargeShell>
	);
}
