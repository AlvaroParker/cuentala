import { Paperclip } from "lucide-react";
import { ExpenseKindIcon } from "@/components/expenses/expense-kind-icon";
import { SectionHeading } from "@/components/layout/page";
import { shortDate } from "@/components/payments/short-date";
import { ListRow, RowList } from "@/components/ui/list-row";
import { Notice } from "@/components/ui/notice";
import type { ExpenseSummary } from "@/lib/types/expense";
import type { ExpenseKind } from "@/lib/types/expense-kind";
import type { MonthlyBill } from "@/lib/types/household-bills";
import type { MySpending } from "@/lib/types/spending-insights";
import { formatMoney } from "@/lib/util/format";

function Category({ iconKey, bill = false }: { iconKey: string; bill?: boolean }) {
	return (
		<span
			className={
				bill
					? "bg-peach grid size-[42px] shrink-0 place-items-center rounded-full"
					: "bg-paper-strong grid size-11 shrink-0 place-items-center rounded-full"
			}
		>
			<ExpenseKindIcon aria-hidden iconKey={iconKey} size={20} />
		</span>
	);
}

function status(expense: ExpenseSummary, viewerId: string) {
	const own = expense.shares.find((s) => s.participant.id === viewerId);
	const { currency } = expense;
	if (expense.payer.id === viewerId) {
		const due = expense.shares.reduce(
			(sum, s) =>
				s.status === "pending" && s.paidToParticipantId === viewerId
					? sum + (s.remainingMinor ?? s.shareAmountMinor)
					: sum,
			0,
		);
		if (due) return <span className="text-positive">Te deben {formatMoney(due, currency)}</span>;
	} else if (own?.shareAmountMinor === 0) return "Sin monto asignado";
	else if (own?.status === "pending")
		return (
			<span className="text-danger">
				Debes {formatMoney(own.remainingMinor ?? own.shareAmountMinor, currency)}
			</span>
		);
	else if (own?.settledMinor) return "Tu parte saldada";
	return "Al día";
}

export function RecentExpenses({
	expenses,
	viewerId,
}: {
	expenses: ExpenseSummary[];
	viewerId: string;
}) {
	if (!expenses.length) return null;
	return (
		<section>
			<SectionHeading action={{ href: "/expenses?pending=all", label: "Ver todos" }}>
				Últimos gastos
			</SectionHeading>
			<RowList className="mt-1" aria-label="Últimos gastos">
				{expenses.map((e) => (
					<ListRow
						key={e.id}
						href={`/expenses/${encodeURIComponent(e.id)}`}
						leading={<Category iconKey={e.kind.iconKey} />}
						title={
							<>
								{e.name}
								{e.hasReceipt && (
									<Paperclip className="ml-1 inline" aria-label="Con comprobante" size={15} />
								)}
							</>
						}
						description={
							<>
								{shortDate(e.expenseDate)} ·{" "}
								{e.payer.id === viewerId ? "Pagaste tú" : "Pagó " + e.payer.name}
								{e.splitMode === "open"
									? " · Cuenta abierta"
									: e.splitMode === "custom"
										? " · División específica"
										: ""}
							</>
						}
						amount={formatMoney(e.amountMinor, e.currency)}
						status={<span className="text-ink-muted">{status(e, viewerId)}</span>}
					/>
				))}
			</RowList>
		</section>
	);
}

export function UpcomingBills({
	bills,
	kinds,
	today,
}: {
	bills: MonthlyBill[];
	kinds: ExpenseKind[];
	today: string;
}) {
	const due = bills
		.filter(
			(bill): bill is MonthlyBill & { dueDate: string } => !bill.paidOn && bill.dueDate !== null,
		)
		.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
	if (!due.length) return null;
	return (
		<section>
			<SectionHeading action={{ href: "/household/bills", label: "Ver cuentas" }}>
				Por vencer
			</SectionHeading>
			<RowList className="mt-1">
				{due.map((b) => {
					const amount = b.actualAmountMinor ?? b.expectedAmountMinor;
					const overdue = b.dueDate < today;
					return (
						<ListRow
							key={b.ruleId}
							title={b.label}
							leading={
								<Category
									iconKey={kinds.find((k) => k.id === b.criteria.kindId)?.iconKey ?? "other"}
									bill
								/>
							}
							description={
								<span className={overdue ? "text-danger" : undefined}>
									{overdue ? "Venció" : "Vence"} el {shortDate(b.dueDate, today)}
								</span>
							}
							amount={amount === null ? "Sin monto" : formatMoney(amount)}
							status={
								<span className="text-pending">
									{b.actualAmountMinor !== null
										? "Boleta recibida"
										: amount !== null
											? "Estimado"
											: "Sin boleta"}
								</span>
							}
						/>
					);
				})}
			</RowList>
		</section>
	);
}

export function PersonalSummaryCards({
	spending,
}: {
	spending: Pick<
		MySpending,
		| "paidUpfrontAmountMinor"
		| "allocatedAmountMinor"
		| "reimbursedAmountMinor"
		| "receivedReimbursementsAmountMinor"
	> | null;
}) {
	return (
		<section>
			<SectionHeading action={{ href: "/statements", label: "Estado de cuenta" }}>
				Tu mes
			</SectionHeading>
			{spending ? (
				<dl className="divide-line divide-y">
					<div className="flex flex-wrap justify-between gap-x-3 py-3">
						<dt>Tu parte de los gastos</dt>
						<dd className="font-bold">{formatMoney(spending.allocatedAmountMinor)}</dd>
					</div>
					<div className="flex flex-wrap justify-between gap-x-3 py-3">
						<dt>Has puesto de tu bolsillo</dt>
						<dd className="font-bold">
							{formatMoney(
								BigInt(spending.paidUpfrontAmountMinor) +
									BigInt(spending.reimbursedAmountMinor) -
									BigInt(spending.receivedReimbursementsAmountMinor),
							)}
						</dd>
					</div>
				</dl>
			) : (
				<Notice tone="pending">No pudimos calcular tu mes. Revisa el estado de cuenta.</Notice>
			)}
		</section>
	);
}
