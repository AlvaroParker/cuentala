import { Paperclip } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconDisc, ListRow, RowList } from "@/components/ui/list-row";
import type { ExpenseSummary } from "@/lib/types/expense";
import { formatMoney } from "@/lib/util/format";
import { expenseKindIcon } from "./expense-kind-icon";
import { expenseBalance, expenseMeta } from "./expense-summary";

interface RowProps {
	expense: ExpenseSummary;
	personalParticipantId?: string | null;
	selected?: boolean;
	onSelect?: (id: string) => void;
}

export function ExpenseRow({ expense, personalParticipantId, selected, onSelect }: RowProps) {
	const status = expenseBalance(expense, personalParticipantId);
	return (
		<ListRow
			className="max-md:py-3"
			href={`/expenses/${expense.id}`}
			prefetch={onSelect ? false : undefined}
			onNavigate={
				onSelect
					? (event) => {
							if (selected === undefined) return;
							event.preventDefault();
							onSelect(expense.id);
						}
					: undefined
			}
			selected={selected}
			leading={
				<IconDisc
					icon={expenseKindIcon(expense.kind.iconKey)}
					className="max-md:max-h-10 max-md:max-w-10"
				/>
			}
			title={
				<>
					{expense.name}
					{expense.hasReceipt && (
						<Paperclip aria-label="Con comprobante" size={15} className="ml-1 inline" />
					)}
				</>
			}
			description={
				<>
					{expenseMeta(expense, personalParticipantId)}
					{expense.splitMode === "open" && status.label !== "Cuenta abierta"
						? " · Cuenta abierta"
						: ""}
				</>
			}
			amount={formatMoney(expense.amountMinor, expense.currency)}
			status={<span className={status.color}>{status.label}</span>}
		/>
	);
}

export function ExpenseList({
	expenses,
	personalParticipantId,
	showPersonalEmptyState = Boolean(personalParticipantId),
	filtered = false,
	selectedId,
	onSelect,
}: {
	expenses: ExpenseSummary[];
	personalParticipantId?: string | null;
	showPersonalEmptyState?: boolean;
	filtered?: boolean;
	selectedId?: string;
	onSelect?: RowProps["onSelect"];
}) {
	if (!expenses.length) {
		const showAll = showPersonalEmptyState || filtered;
		return (
			<EmptyState
				illustration="boleta"
				title={
					showPersonalEmptyState
						? "No tienes pagos pendientes"
						: filtered
							? "No encontramos gastos"
							: "Todavía no hay gastos"
				}
				description={
					showPersonalEmptyState
						? "Tus reembolsos están al día. Cuando tengas una parte pendiente, aparecerá aquí."
						: filtered
							? "Prueba con otro nombre o cambia los filtros."
							: "Cuando registres un gasto compartido, aparecerá aquí con su división."
				}
				action={
					showAll ? (
						<ButtonLink variant="secondary" href="/expenses?pending=all">
							Ver todos los gastos
						</ButtonLink>
					) : (
						<ButtonLink href="/expenses/new">Agregar el primer gasto</ButtonLink>
					)
				}
			/>
		);
	}
	return (
		<RowList className={onSelect ? "border-b-0" : undefined}>
			{expenses.map((expense) => (
				<ExpenseRow
					key={expense.id}
					expense={expense}
					personalParticipantId={personalParticipantId}
					selected={selectedId ? selectedId === expense.id : undefined}
					onSelect={onSelect}
				/>
			))}
		</RowList>
	);
}
