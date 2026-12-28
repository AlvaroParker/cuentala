"use client";

import { ArrowRight, Paperclip, Plus, SlidersHorizontal } from "lucide-react";
import { Page, SectionHeading } from "@/components/layout/page";
import { MonthStepper } from "@/components/ui/month-stepper";
import { ListRow, RowList } from "@/components/ui/list-row";
import { Panel } from "@/components/ui/panel";
import { BillIcon, monthLabel, shortDate } from "./bill-display";
import { useSubview } from "./use-subview";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import type { BillInbox, MonthlyBill } from "@/lib/types/household-bills";
import { formatMoney, formatMonth } from "@/lib/util/format";
import { participantNames, withoutDepartureNote } from "@/lib/util/participant-names";
import { BillDetail } from "./bill-detail";
import { BillNotices } from "./bill-notices";
import type { BillNoticesInbox } from "@/lib/types/bill-observations";
import { BillRules, type RuleSettings } from "./bill-rules";

function offsetMonth(month: string, step: number) {
	const date = new Date(month + "-01T00:00:00Z");
	date.setUTCMonth(date.getUTCMonth() + step);
	return date.toISOString().slice(0, 7);
}

/** Number namesakes as elsewhere, keeping the inbox wording for people who left. */
function billNames(inbox: BillInbox): ReadonlyMap<string, string> {
	const labels = participantNames(
		inbox.participants.map((p, sortOrder) => ({ ...p, slug: p.id, sortOrder })),
	);
	return new Map(
		inbox.participants.map(({ id, active }) => {
			const label = labels.get(id)!;
			return [id, active ? label : withoutDepartureNote(label) + " (ya salió)"];
		}),
	);
}

function expenseStatus(bill: MonthlyBill) {
	const e = bill.expense;
	if (bill.deletedExpenseId) return "Gasto eliminado";
	if (bill.draft) return "Gasto en preparación";
	if (bill.charge) return "Por acordar en una salida";
	if (!e) return "Sin gasto vinculado";
	const label = e.changed ? "Gasto modificado" : "Gasto vinculado";
	const paid = e.remainingMinor
		? formatMoney(e.remainingMinor, e.currency) + " por reembolsar"
		: e.settledMinor
			? e.settledMinor === e.reimbursedMinor
				? "Saldado por acuerdos"
				: "Saldado con transferencias y acuerdos"
			: e.reimbursedMinor
				? "Reembolsos completos"
				: "Sin reembolsos";
	return label + " · " + paid;
}

function BillRow({
	bill,
	names,
	today,
	viewerId,
	iconKey,
	open,
}: {
	bill: MonthlyBill;
	names: ReadonlyMap<string, string>;
	today: string;
	viewerId: string;
	iconKey?: string;
	open: (action?: "invoice" | "pay") => void;
}) {
	const amount = bill.actualAmountMinor ?? bill.expectedAmountMinor;
	const money = amount === null ? "Sin monto" : formatMoney(amount);
	const estimated = bill.actualAmountMinor === null;
	const overdue = bill.dueDate && bill.dueDate < today;
	const due = bill.dueDate
		? (overdue ? "Venció el " : "Vence el ") + shortDate(bill.dueDate, today)
		: "Sin vencimiento";
	const responsibility =
		bill.responsibleId === viewerId
			? "Te toca a ti"
			: bill.responsibleId
				? "Le toca a " + (names.get(bill.responsibleId) ?? "un integrante que salió")
				: null;
	const file = bill.invoice && (
		<Paperclip size={15} className="inline" aria-label="Archivo adjunto" />
	);
	const status = expenseStatus(bill);
	if (bill.paidOn) {
		const finished =
			bill.expense &&
			!bill.expense.remainingMinor &&
			!bill.expense.changed &&
			!estimated &&
			bill.expense.amountMinor === amount;
		return (
			<ListRow
				onClick={() => open()}
				leading={<BillIcon tone="mint" iconKey={iconKey} />}
				title={bill.label}
				amount={money}
				description={
					<>
						Proveedor pagado el {shortDate(bill.paidOn, today)} {file}
						{estimated && <span className="block">Boleta por recibir</span>}
					</>
				}
				status={
					<span className={finished ? "text-ink-muted" : "text-pending"}>
						{finished
							? "Al día"
							: !bill.expense
								? status
								: bill.expense.changed
									? "Gasto modificado"
									: !estimated && bill.expense.amountMinor !== amount
										? "Monto distinto de la boleta"
										: bill.expense.remainingMinor
											? "Faltan reembolsos"
											: "Gasto vinculado"}
						{bill.expense && (
							<span className={bill.expense.remainingMinor ? "block" : "sr-only"}>{status}</span>
						)}
					</span>
				}
			/>
		);
	}
	return (
		<li>
			<Panel className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-[18px] [overflow-wrap:anywhere] md:p-[18px]">
				<button
					type="button"
					className="grid w-full min-w-0 gap-3 text-left hover:underline"
					onClick={() => open()}
				>
					<span className="flex flex-wrap items-start gap-3 leading-[1.4]">
						<BillIcon iconKey={iconKey} tone="peach" />
						<span className="min-w-0 flex-[1_1_4rem] max-[360px]:basis-1/2">
							<strong>{bill.label}</strong>
							<span
								className={
									overdue
										? "text-danger block text-sm font-semibold"
										: "text-ink-muted block text-sm"
								}
							>
								{due}
							</span>
							{responsibility && (
								<span className="text-ink-muted block text-sm">{responsibility}</span>
							)}
						</span>
						<span className="ml-auto max-w-[45%] min-w-min text-right wrap-break-word max-[360px]:max-w-full">
							<strong className="text-[1.1875rem] whitespace-nowrap tabular-nums">{money}</strong>
							<span className="text-pending block text-sm font-semibold">
								{file}{" "}
								{estimated ? (amount === null ? "Por recibir" : "Estimado") : "Boleta recibida"}
							</span>
						</span>
					</span>
					{status !== "Sin gasto vinculado" && (
						<span className="text-ink-muted col-span-full text-sm">{status}</span>
					)}
					<span className="sr-only">
						Por pagar al proveedor. {status === "Sin gasto vinculado" && status}
					</span>
				</button>
				<Button variant="text" className="text-left wrap-break-word" onClick={() => open()}>
					Ver detalle <ArrowRight aria-hidden size={17} />
				</Button>
				<Button
					className="relative"
					size="sm"
					variant={estimated ? "secondary" : "primary"}
					onClick={() => open(estimated ? "invoice" : "pay")}
				>
					{estimated ? "Agregar boleta" : "Marcar pagada"}
				</Button>
			</Panel>
		</li>
	);
}

export function BillsInbox({
	icons = {},
	inbox,
	observations,
	today,
	viewerId,
	settings,
}: {
	icons?: Record<string, string>;
	inbox: BillInbox;
	observations: BillNoticesInbox | null;
	today: string;
	viewerId: string;
	settings: RuleSettings | null;
}) {
	const router = useRouter();
	const [pending, startTransition] = useTransition();
	// An open bill keeps the revision it was opened with, so a refresh cannot apply its
	// edits, file or chosen expense to a version the person has not seen.
	const [view, setView] = useState<
		| { type: "month" | "rules" }
		| { type: "bill"; bill: MonthlyBill; action?: "invoice" | "pay" }
		| null
	>(null);
	const [notice, setNotice] = useState("");
	const { bills, month } = inbox;
	const names = billNames(inbox);
	const monthName = formatMonth(month);
	const outstanding = bills.filter((b) => !b.paidOn);
	const paid = bills.filter((b) => b.paidOn).sort((a, b) => b.paidOn!.localeCompare(a.paidOn!));
	const total = outstanding.reduce(
		(sum, b) => sum + BigInt(b.actualAmountMinor ?? b.expectedAmountMinor ?? 0),
		0n,
	);
	const unknown = outstanding.some(
		(b) => b.actualAmountMinor === null && b.expectedAmountMinor === null,
	);
	const remember = useSubview(view?.type === "rules", () => {});
	const openRules = () => {
		remember("bill-rules");
		setView({ type: "rules" });
	};
	const row = (b: MonthlyBill) => (
		<BillRow
			key={b.ruleId}
			bill={b}
			names={names}
			viewerId={viewerId}
			today={today}
			iconKey={b.criteria.kindId ? icons[b.criteria.kindId] : undefined}
			open={(action) => setView({ type: "bill", bill: b, action })}
		/>
	);
	function navigate(value: string) {
		setView(null);
		startTransition(() => router.push("/household/bills?month=" + value, { scroll: false }));
	}
	function saved(message: string) {
		setNotice(message);
		setView(null);
		startTransition(() => router.refresh());
	}
	if (view?.type === "rules" && settings)
		return (
			<BillRules
				inbox={inbox}
				names={names}
				viewerId={viewerId}
				settings={settings}
				close={() => setView(null)}
				saved={saved}
			/>
		);
	return (
		<Page
			title={"Cuentas de " + monthName.split(" ")[0]}
			back={{ href: "/household", label: "Volver" }}
			actions={
				<div className="flex min-w-0 flex-wrap items-center gap-3 max-md:w-full">
					<MonthStepper
						label={monthLabel(month)}
						previous={month === "1000-01" ? null : () => navigate(offsetMonth(month, -1))}
						next={month === "9999-12" ? null : () => navigate(offsetMonth(month, 1))}
						onChoose={() => setView({ type: "month" })}
						disabled={pending}
					/>
					{settings && inbox.rules.length > 0 && (
						<Button id="bill-rules" size="sm" variant="secondary" onClick={openRules}>
							<SlidersHorizontal aria-hidden size={18} />
							Reglas
						</Button>
					)}
				</div>
			}
		>
			<div className="-mt-2.5 mb-[22px] flex flex-wrap items-center justify-between gap-2">
				{!!bills.length && (
					<p>
						{outstanding.length ? (
							<>
								{unknown ? "Al menos " : ""}
								<strong className="text-[1.1875rem] whitespace-nowrap tabular-nums">
									{formatMoney(total)}
								</strong>{" "}
								por pagar{unknown ? " · Faltan montos por confirmar" : ""}
							</>
						) : (
							"Todo pagado a proveedores"
						)}
					</p>
				)}
				<p id="bill-status" tabIndex={-1} role="status" className="text-ink-muted text-sm">
					{pending ? "Actualizando…" : notice}
				</p>
			</div>

			<BillNotices
				inbox={inbox}
				names={names}
				observations={observations}
				pending={pending}
				saved={saved}
			/>
			<section aria-label={"Cuentas de " + monthName} aria-busy={pending}>
				{bills.length ? (
					<div className="grid items-start gap-8 md:grid-cols-2 md:gap-9 lg:gap-14">
						<section>
							<SectionHeading>Por pagar</SectionHeading>
							{outstanding.length ? (
								<ul className="mt-3.5 grid gap-3">{outstanding.map(row)}</ul>
							) : (
								<p className="text-ink-muted mt-3">No quedan cuentas por pagar al proveedor.</p>
							)}
						</section>
						<section>
							<SectionHeading>Pagadas</SectionHeading>
							{paid.length ? (
								<RowList className="mt-2">{paid.map(row)}</RowList>
							) : (
								<p className="text-ink-muted mt-3">Aún no hay pagos a proveedores.</p>
							)}
						</section>
					</div>
				) : (
					<EmptyState
						illustration="boleta"
						title="Aún no hay cuentas este mes"
						description={
							settings
								? "Define cuándo llegan las cuentas y quién se encarga de pagarlas."
								: "Cuando alguien que administra la casa configure las cuentas, podrás registrar boletas y pagos aquí."
						}
						action={
							settings && !inbox.rules.length ? (
								<Button id="bill-rules" onClick={openRules}>
									<Plus size={18} aria-hidden />
									Crear la primera regla
								</Button>
							) : undefined
						}
					/>
				)}
			</section>
			{view?.type === "month" && (
				<Dialog title="Elegir mes" open onClose={() => setView(null)}>
					<form
						className="grid gap-5"
						onSubmit={(event) => {
							event.preventDefault();
							navigate(String(new FormData(event.currentTarget).get("month")));
						}}
					>
						<Field
							label="Mes de la cuenta"
							id="month"
							type="month"
							name="month"
							defaultValue={month}
							min="1000-01"
							max="9999-12"
							required
						/>
						<Button type="submit">Ver cuentas</Button>
					</form>
				</Dialog>
			)}
			{view?.type === "bill" && (
				<BillDetail
					initial={view.action}
					applied={observations?.applied.find((item) => item.ruleId === view.bill.ruleId)}
					opened={view.bill}
					latest={bills.find((b) => b.ruleId === view.bill.ruleId) ?? null}
					names={names}
					today={today}
					viewerId={viewerId}
					close={() => setView(null)}
					saved={saved}
				/>
			)}
		</Page>
	);
}
