import { Page, SectionHeading } from "@/components/layout/page";
import { ListRow, RowList } from "@/components/ui/list-row";
import { Panel } from "@/components/ui/panel";
import { PrintStatement } from "@/components/departures/print-statement";
import { BRAND } from "@/lib/const/brand";
import { Check } from "lucide-react";
import { IssueStatement } from "@/components/departures/issue-statement";
import { Disclosure } from "@/components/ui/disclosure";
import { shortDate } from "@/components/payments/short-date";
import { withoutDepartureNote } from "@/lib/util/participant-names";
import {
	nameOf,
	paymentTitle,
	type Names,
	reconstructionNote,
} from "@/components/departures/parts";
import { Badge } from "@/components/ui/badge";
import type { DepartureScope } from "@/lib/api/departures";
import type {
	ChargeState,
	DepartureAccounts,
	DepartureCharge,
	FinalStatement,
	FinalStatementSnapshot,
	StatementAgreement,
	StatementReview,
} from "@/lib/types/departure";
import { formatDateTime, formatExpenseDate, formatMoney as money } from "@/lib/util/format";
import { santiagoDay } from "@/lib/util/monthly-statement";
import { joinNames, reimbursement } from "@/lib/util/departure";

// Keep the column headings available to screen readers when values stack under the expense.
const tableLayout = [
	"w-full text-right tabular-nums [&_td]:[overflow-wrap:normal]",
	"@max-[20rem]/values:block @max-[20rem]/values:[&_thead]:sr-only @max-[20rem]/values:[&_tbody]:block",
	"@max-[20rem]/values:[&_tbody_tr]:grid @max-[20rem]/values:[&_tbody_tr]:py-2 @max-[20rem]/values:[&_tbody_th]:w-full",
	"@max-[20rem]/values:[&_td]:flex @max-[20rem]/values:[&_td]:flex-wrap @max-[20rem]/values:[&_td]:justify-between",
	"@max-[20rem]/values:[&_td]:gap-x-3 @max-[20rem]/values:[&_td]:py-1",
].join(" ");
const stackedLabel = "text-ink-muted hidden font-normal @max-[20rem]/values:block";

interface FinalStatementsProps {
	review: StatementReview | null;
	scope: DepartureScope;
	statements: FinalStatement[];
}

/**
 * Numbered copies of what was open on a given day. They document the accounts but never move them,
 * so each line also shows what is left of it today.
 */
export function FinalStatements({ review, scope, statements }: FinalStatementsProps) {
	const current = review?.kind === "review" ? review : null;
	const kept = statements.find(({ reviewToken }) => reviewToken === current?.reviewToken);
	const path =
		scope.kind === "member"
			? `/departures/${encodeURIComponent(scope.departureId)}`
			: `/former/${encodeURIComponent(scope.participantId)}`;
	return (
		<Panel role="region" aria-labelledby="statements-title">
			<SectionHeading id="statements-title">Estado final</SectionHeading>
			<p className="text-ink-muted mt-3 leading-[1.4]">
				Guarda los saldos, las cuentas y los acuerdos de la salida con sus transferencias
				relacionadas. La copia no incluye comprobantes ni pagos anulados. Guardarla no cambia los
				saldos.
			</p>
			{review?.kind === "unsupported_currency" ? (
				<p className="text-pending mt-4">
					No se puede guardar un estado final nuevo, porque hay gastos o transferencias en otra
					moneda y {BRAND.name} solo suma pesos chilenos.
				</p>
			) : null}
			{current ? (
				<div className="mt-3">
					<Month snapshot={current.snapshot} />
					{kept ? (
						<p className="text-positive-strong mt-3 flex min-h-11 items-center gap-2 font-semibold">
							<Check aria-hidden className="shrink-0" size={16} /> El estado final n.º {kept.number}{" "}
							ya guarda esto.
						</p>
					) : (
						<IssueStatement
							issued={statements.length > 0}
							reviewToken={current.reviewToken}
							scope={scope}
						/>
					)}
				</div>
			) : null}
			{statements.length > 0 && (
				<RowList className="mt-3 border-b-0">
					{statements.map((statement) => (
						<ListRow
							key={statement.id}
							href={path + "?estado=" + encodeURIComponent(statementKey(statement))}
							chevron
							title={`Estado final n.º ${statement.number}`}
							description={`${shortDate(santiagoDay(statement.issuedAt))} · Lo guardó ${statement.issuedByName}`}
						/>
					))}
				</RowList>
			)}
		</Panel>
	);
}

// Numbers restart when a person leaves again. Include the saved time to distinguish copies.
export function statementKey(statement: FinalStatement) {
	return statement.number + "-" + statement.issuedAt;
}

export function StatementDocument({
	accounts,
	names,
	statement,
	back,
}: {
	accounts: DepartureAccounts;
	names: Names;
	statement: FinalStatement;
	back: string;
}) {
	const own = names.subjectId === names.viewerId;
	const { number, snapshot, issuedAt, issuedByName } = statement;
	const subject = withoutDepartureNote(
		snapshot.people.find((person) => person.id === names.subjectId)?.name ??
			nameOf(names, names.subjectId),
	);
	const owed = snapshot.lines.filter(
		(line) => line.debtorId === names.subjectId && line.remainingMinor > 0,
	);
	const due = snapshot.lines.filter(
		(line) => line.creditorId === names.subjectId && line.remainingMinor > 0,
	);
	return (
		<Page
			width={820}
			title={`Estado final n.º ${number}`}
			back={{ href: back, label: "Volver" }}
			actions={<PrintStatement />}
			description={`${subject}, con salida el ${formatExpenseDate(snapshot.departureOn)}. Lo guardó ${issuedByName} el ${formatDateTime(issuedAt).replace(/\.$/, "")}. Es una copia, no cambia si después corrigen algo.`}
		>
			<article data-statement="" className="@container/values min-w-0 [overflow-wrap:anywhere]">
				<SectionHeading>Deudas ese día</SectionHeading>
				{(owed.length > 1 || due.length > 1) && (
					<p className="text-ink-muted mt-2">
						{[
							owed.length > 1 && `${own ? "Debías" : "Debía"} ${money(snapshot.owedMinor)}`,
							due.length > 1 && `${own ? "Te debían" : "Le debían"} ${money(snapshot.dueMinor)}`,
						]
							.filter(Boolean)
							.join(" · ")}
					</p>
				)}
				{snapshot.lines.length ? (
					<table
						className={`${tableLayout} [&_tr]:border-line mt-2 max-md:text-[.9375rem] [&_td]:px-2 [&_td]:py-3 [&_th]:px-2 [&_th]:py-3 [&_tr]:border-b`}
					>
						<caption className="sr-only">
							Pendiente al guardar el estado final y pendiente hoy
						</caption>
						<thead className="border-line border-b">
							<tr>
								<th className="w-1/2 text-left" scope="col">
									Gasto
								</th>
								<th scope="col">Ese día</th>
								<th scope="col">Hoy</th>
							</tr>
						</thead>
						<tbody className="divide-line divide-y align-top">
							{snapshot.lines.map((line) => {
								const today = accounts.lines.find(({ shareId }) => shareId === line.shareId);
								const owes = line.debtorId === names.subjectId;
								const otherId = owes ? line.creditorId : line.debtorId;
								const otherName = savedName(snapshot, names, otherId);
								const direction = own
									? owes
										? `Le debías a ${otherName}`
										: `${otherName} te debía`
									: otherId === names.viewerId
										? owes
											? `${subject} te debía`
											: `Le debías a ${subject}`
										: owes
											? `${subject} le debía a ${otherName}`
											: `${otherName} le debía a ${subject}`;
								return (
									<tr key={line.shareId}>
										<th className="text-left font-normal" scope="row">
											<span className="font-semibold">{line.name}</span>
											<span className="text-ink-muted block text-sm">{direction}</span>
										</th>
										<td>
											<span aria-hidden className={stackedLabel}>
												Ese día
											</span>
											{money(line.remainingMinor)}
										</td>
										<td className="font-semibold">
											<span aria-hidden className={stackedLabel}>
												Hoy
											</span>
											{!today ? (
												<span className="text-pending-strong">Ya no está</span>
											) : today.remainingMinor ? (
												money(today.remainingMinor)
											) : (
												<span className="text-positive-strong">
													{today.settledMinor ? "Saldado" : "Pagado"}
												</span>
											)}
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				) : (
					<p className="text-ink-muted mt-1">Ninguna deuda pendiente.</p>
				)}
				<KeptAgreements agreements={snapshot.agreements} names={names} />
				<SavedTransfers names={names} snapshot={snapshot} />
				<SavedCharges names={names} snapshot={snapshot} />
				<Month snapshot={snapshot} />
			</article>
		</Page>
	);
}
/** The agreements that were in force or open that day. Their amounts are already in the table. */
function KeptAgreements({
	agreements,
	names: { viewerId, subjectId },
}: {
	agreements: StatementAgreement[];
	names: Names;
}) {
	if (!agreements.length) return null;
	return (
		<div className="mt-4">
			<h3 className="font-semibold">Acuerdos entre varias personas ese día</h3>
			<ul className="text-ink-muted mt-1">
				{agreements.map(({ id, lines, payment, people, status, undoRequested }) => {
					const others = joinNames(
						people.filter((person) => person.id !== subjectId).map(({ name }) => name),
					);
					const own = viewerId === subjectId;
					const reduced = (side: "debtorId" | "creditorId") =>
						lines.filter((l) => l[side] === subjectId).reduce((sum, l) => sum + l.amountMinor, 0);
					const owed = reduced("debtorId");
					const due = reduced("creditorId");
					return (
						<li key={id}>
							Acuerdo con {others}.
							{status === "applied" ? (
								<dl>
									{owed > 0 && (
										<Part
											label={own ? "Rebaja de lo que debías" : "Rebaja de lo que debía"}
											amount={money(owed)}
										/>
									)}
									{due > 0 && (
										<Part
											label={own ? "Rebaja de lo que te debían" : "Rebaja de lo que le debían"}
											amount={money(due)}
										/>
									)}
									{payment && (
										<Part
											label={
												payment.payerId === subjectId
													? "Transferencia enviada"
													: "Transferencia recibida"
											}
											amount={money(payment.amountMinor)}
										/>
									)}
								</dl>
							) : (
								" No estaba aplicado, así que no cambió nada."
							)}
							{undoRequested && " Se había pedido deshacerlo."}
						</li>
					);
				})}
			</ul>
		</div>
	);
}

/** Who someone was in the saved copy, falling back to what the reader may already see. */
function savedName(snapshot: FinalStatementSnapshot, names: Names, id: string): string {
	if (id === names.viewerId) return "ti";
	return snapshot.people.find((person) => person.id === id)?.name ?? nameOf(names, id);
}

/**
 * The money that had moved by then and where each peso was. It already lowered the debts above, so
 * none of it is added to or taken from them.
 */
function SavedTransfers({ names, snapshot }: { names: Names; snapshot: FinalStatementSnapshot }) {
	const { transfers } = snapshot;
	if (!transfers.length) return null;
	const unused = transfers.reduce((sum, { unappliedMinor }) => sum + unappliedMinor, 0);
	return (
		<Disclosure
			className="first-of-type:mt-6"
			summary={
				<span>
					Transferencias relacionadas ({transfers.length})
					{unused ? <span className="font-normal"> · {money(unused)} sin usar</span> : null}
				</span>
			}
		>
			<p className="text-ink-muted max-w-prose">
				Los saldos ya descuentan lo aplicado de cada transferencia.
			</p>
			<ul className="divide-line divide-y">
				{transfers.map((transfer) => {
					const { currency } = transfer;
					const unknownOriginal =
						transfer.evidence === "reconstructed_unverified" &&
						transfer.originalAmountMinor === null;
					const note = reconstructionNote(transfer);
					const beneficiary =
						transfer.debtorId === names.viewerId
							? "a tu favor"
							: `a favor de ${savedName(snapshot, names, transfer.debtorId)}`;
					return (
						<li className="py-3" key={transfer.id}>
							<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 font-semibold">
								<span className="min-w-0 [overflow-wrap:anywhere]">
									{paymentTitle({ ...names, people: snapshot.people }, transfer)}
								</span>
								<span className="min-w-0 text-right tabular-nums">
									{unknownOriginal ? <span className="font-normal">Al menos </span> : null}
									{money(transfer.originalAmountMinor ?? transfer.amountMinor, currency)}
								</span>
							</div>
							<p className="text-ink-muted">
								{transfer.paidOn ? shortDate(transfer.paidOn) : "Sin fecha de pago"} · Registrada el{" "}
								{shortDate(santiagoDay(transfer.recordedAt))}
							</p>
							{note ? (
								<p
									className={
										transfer.evidence === "reconstructed" ? "text-ink-muted" : "text-pending-strong"
									}
								>
									{note}
								</p>
							) : null}
							<dl className="mt-1">
								{transfer.uses.map((use) => (
									<Part
										amount={money(use.amountMinor, currency)}
										key={use.allocationId}
										label={
											use.held
												? `Reservado para ${use.expenseName}, gasto eliminado`
												: `Pagaba ${use.expenseName}`
										}
									/>
								))}
								{transfer.settledMinor ? (
									<Part
										amount={money(transfer.settledMinor, currency)}
										label="Pagaba un acuerdo entre varias personas"
									/>
								) : null}
								{transfer.retiredMinor ? (
									<Part
										amount={money(transfer.retiredMinor, currency)}
										label="Se anuló o archivó"
									/>
								) : null}
								{transfer.unappliedMinor ? (
									<Part
										amount={money(transfer.unappliedMinor, currency)}
										className="text-pending-strong font-semibold"
										label="Sin usar"
									/>
								) : null}
								{transfer.creditMinor ? (
									<Part
										amount={money(transfer.creditMinor, currency)}
										className="text-ink-muted pl-4"
										label={`De eso, ${beneficiary}`}
									/>
								) : null}
							</dl>
						</li>
					);
				})}
			</ul>
		</Disclosure>
	);
}

const chargeStates: Record<
	ChargeState,
	{ label: string; tone: "neutral" | "paid" | "pending" | "settled" }
> = {
	applied: { label: "Acordada", tone: "paid" },
	declined: { label: "Rechazada", tone: "neutral" },
	expected: { label: "Por llegar", tone: "pending" },
	outdated: { label: "Había que rehacerla", tone: "pending" },
	proposed: { label: "Por acordar", tone: "pending" },
	replaced: { label: "Reemplazada", tone: "neutral" },
	withdrawn: { label: "Retirada", tone: "neutral" },
};

function chargeDay(charge: DepartureCharge): string {
	if (charge.periodStart && charge.periodEnd)
		return `Del ${shortDate(charge.periodStart)} al ${shortDate(charge.periodEnd)}${charge.expenseOn ? `. Fecha del gasto: ${shortDate(charge.expenseOn)}` : ""}`;
	if (charge.expenseOn) return `Con fecha ${shortDate(charge.expenseOn)}`;
	return `Propuesta el ${shortDate(santiagoDay(charge.proposedAt))}`;
}

/** The signed amounts explain the original split. Only debt lines say what was still unpaid. */
function SavedReimbursement({
	charge,
	snapshot,
	names,
}: {
	charge: DepartureCharge;
	snapshot: FinalStatementSnapshot;
	names: Names;
}) {
	const { creditorId, parts, state } = charge;
	if (!creditorId || state === "outdated" || !parts.length) return null;
	const subject = snapshot.participantId;
	const receives = creditorId === subject;
	const { debts, totalMinor } = reimbursement(
		receives ? parts : parts.filter((p) => p.participantId === subject),
		creditorId,
	);
	if (!debts.length) return null;
	const label = (id: string) =>
		charge.counterparties?.find((p) => p.id === id)?.name ?? savedName(snapshot, names, id);
	const applied = state === "applied";
	const pending = snapshot.lines
		.filter((l) => l.chargeId === charge.id)
		.reduce((sum, l) => sum + l.remainingMinor, 0);
	return (
		<>
			<Part
				label={applied ? "Reembolso acordado" : "Reembolso propuesto"}
				amount={money(totalMinor)}
				className="font-semibold"
			/>
			{debts.map(({ participantId, amountMinor }) => (
				<Part
					key={participantId}
					label={receives ? `De ${label(participantId)}` : `A ${label(creditorId)}`}
					amount={money(amountMinor)}
					className="text-ink-muted pl-3"
				/>
			))}
			{applied && <Part label="Pendiente al guardar" amount={money(pending)} />}
		</>
	);
}

/** Bills and adjustments of the departure as they stood. Only agreed ones had become expenses. */
function SavedCharges({ names, snapshot }: { names: Names; snapshot: FinalStatementSnapshot }) {
	const { charges } = snapshot;
	if (!charges.length) return null;
	const own = snapshot.participantId === names.viewerId;
	return (
		<Disclosure
			className="first-of-type:mt-6"
			summary={`Cuentas y ajustes de la salida (${charges.length})`}
		>
			<p className="text-ink-muted max-w-prose">
				Solo las acordadas se volvieron gastos. Las demás no eran deuda.
			</p>
			<ul className="divide-line divide-y">
				{charges.map((charge) => {
					const state = chargeStates[charge.state];
					const share = charge.parts.find((p) => p.participantId === snapshot.participantId);
					return (
						<li className="py-3" key={charge.id}>
							<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
								<span className="min-w-0 flex-1 basis-40 font-semibold [overflow-wrap:anywhere]">
									{charge.label}
								</span>
								<Badge tone={state.tone}>{state.label}</Badge>
							</div>
							<p className="text-ink-muted">{chargeDay(charge)}</p>
							<dl className="mt-1">
								<Part
									amount={charge.totalMinor === null ? "Sin monto" : money(charge.totalMinor)}
									label="Total"
								/>
								{charge.kind === "bill" && (
									<Part
										label={own ? "Tu parte" : "Su parte"}
										amount={share ? money(share.amountMinor) : "Sin definir"}
									/>
								)}
								<SavedReimbursement charge={charge} names={names} snapshot={snapshot} />
							</dl>
						</li>
					);
				})}
			</ul>
		</Disclosure>
	);
}

function Part({
	amount,
	className = "",
	label,
}: {
	amount: string;
	className?: string;
	label: string;
}) {
	return (
		<div
			className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-0.5 ${className}`}
		>
			<dt className="min-w-0 [overflow-wrap:anywhere]">{label}</dt>
			<dd className="min-w-0 text-right tabular-nums">{amount}</dd>
		</div>
	);
}

type Balance = FinalStatementSnapshot["month"]["owed"]["closing"];

function balance({ amountMinor, beforeUndatedMinor, minimumMinor }: Balance) {
	return amountMinor === null
		? `${money(minimumMinor)} a ${money(beforeUndatedMinor)}`
		: money(amountMinor);
}

function Month({ snapshot }: { snapshot: FinalStatementSnapshot }) {
	const { due, month, owed } = snapshot.month;
	const label = new Date(`${month}-01T00:00:00Z`).toLocaleDateString("es-CL", {
		month: "long",
		timeZone: "UTC",
		year: "numeric",
	});
	const rows = [
		["Saldo inicial", balance(owed.opening), balance(due.opening)],
		["Por gastos", money(owed.incurredMinor), money(due.incurredMinor)],
		["Abonos", money(owed.appliedMinor), money(due.appliedMinor)],
		...(owed.offsetMinor || due.offsetMinor
			? [["Por compensaciones", money(owed.offsetMinor), money(due.offsetMinor)]]
			: []),
		...(owed.redirectedMinor || due.redirectedMinor
			? [["Por acuerdos de pago", money(owed.redirectedMinor), money(due.redirectedMinor)]]
			: []),
		["Saldo final", balance(owed.closing), balance(due.closing)],
	];
	return (
		<Disclosure
			className="@container/values first-of-type:mt-6"
			summary={`Movimientos de ${label}`}
		>
			<table className={`${tableLayout} [&_td]:py-1.5 [&_td]:pl-2 [&_th]:py-1.5`}>
				<caption className="sr-only">Movimientos de {label}</caption>
				<thead>
					<tr className="border-line border-b">
						<th className="text-left" scope="col">
							{label}
						</th>
						<th scope="col">Por pagar</th>
						<th scope="col">Por recibir</th>
					</tr>
				</thead>
				<tbody>
					{rows.map(([title, mine, theirs]) => (
						<tr key={title}>
							<th className="text-left font-normal" scope="row">
								{title}
							</th>
							<td>
								<span aria-hidden className={stackedLabel}>
									Por pagar
								</span>
								{mine}
							</td>
							<td>
								<span aria-hidden className={stackedLabel}>
									Por recibir
								</span>
								{theirs}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</Disclosure>
	);
}
