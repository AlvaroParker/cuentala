import { ExpenseRow } from "@/components/expenses/expense-list";
import { BillIcon } from "@/components/household/bill-display";
import { SectionHeading } from "@/components/layout/page";
import { shortDate } from "@/components/payments/short-date";
import { ListRow, RowList } from "@/components/ui/list-row";
import { Notice } from "@/components/ui/notice";
import type { ExpenseSummary } from "@/lib/types/expense";
import type { ExpenseKind } from "@/lib/types/expense-kind";
import type { MonthlyBill } from "@/lib/types/household-bills";
import type { MySpending } from "@/lib/types/spending-insights";
import { formatMoney } from "@/lib/util/format";

export function RecentExpenses({
	expenses,
	viewerId,
}: {
	expenses: ExpenseSummary[];
	viewerId: string;
}) {
	if (!expenses.length) return null;
	return (
		<section className="md:order-first">
			<SectionHeading action={{ href: "/expenses?pending=all", label: "Ver todos" }}>
				Últimos gastos
			</SectionHeading>
			<RowList className="mt-1" aria-label="Últimos gastos">
				{expenses.map((expense) => (
					<ExpenseRow expense={expense} viewerId={viewerId} key={expense.id} />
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
								<BillIcon
									iconKey={kinds.find((k) => k.id === b.criteria.kindId)?.iconKey}
									tone="peach"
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
