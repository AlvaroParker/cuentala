import { IconDisc, ListRow, RowList } from "@/components/ui/list-row";
import { expenseKindIcon } from "./expense-kind-icon";
import { expenseMeta, shortExpenseDate } from "./expense-summary";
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
											{shortExpenseDate(santiagoDate(expense.deletedAt))}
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
