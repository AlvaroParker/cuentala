import { IconDisc, ListRow, RowList } from "@/components/ui/list-row";
import { expenseKindIcon } from "./expense-kind-icon";
import { expenseMeta } from "./expense-summary";
import { shortDate } from "@/components/payments/short-date";
import type { ExpenseSummary } from "@/lib/types/expense";
import { formatDateTime, formatMoney } from "@/lib/util/format";
import { santiagoDate } from "@/lib/util/calendar";

export function DeletedExpenseList({
	deletedBy,
	expenses,
	viewer,
}: {
	deletedBy: ReadonlyMap<string, string>;
	expenses: ExpenseSummary[];
	viewer: string;
}) {
	return (
		<RowList>
			{expenses.map((expense) => {
				const actor = deletedBy.get(expense.id);
				return (
					<ListRow
						key={expense.id}
						href={`/expenses/${expense.id}/history`}
						leading={<IconDisc icon={expenseKindIcon(expense.kind.iconKey)} />}
						title={expense.name}
						description={
							<>
								{expenseMeta(expense, viewer)}
								{expense.deletedAt && (
									<>
										{" "}
										· {actor ? `${actor} lo eliminó` : "Se eliminó"} el{" "}
										<time dateTime={expense.deletedAt} title={formatDateTime(expense.deletedAt)}>
											{shortDate(santiagoDate(expense.deletedAt))}
										</time>
									</>
								)}
							</>
						}
						amount={
							<span className="text-ink-muted">
								{formatMoney(expense.amountMinor, expense.currency)}
							</span>
						}
						chevron
					/>
				);
			})}
		</RowList>
	);
}
