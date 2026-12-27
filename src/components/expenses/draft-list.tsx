import { FilePenLine } from "lucide-react";
import { draftEditedLabel } from "@/components/expenses/draft-labels";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { IconDisc, ListRow, RowList } from "@/components/ui/list-row";
import { type ExpenseDraftSummary, expenseDraftPath } from "@/lib/types/expense-draft";
import { santiagoDate, addDays } from "@/lib/util/calendar";
import { formatMoney } from "@/lib/util/format";
import { shortExpenseDate } from "./expense-summary";

export function DraftList({ drafts }: { drafts: ExpenseDraftSummary[] }) {
	if (!drafts.length)
		return (
			<EmptyState
				illustration="boleta"
				title="No tienes borradores"
				description="Si te falta un dato al agregar un gasto, elige «Guardar borrador» y termínalo después."
				action={<ButtonLink href="/expenses/new">Agregar gasto</ButtonLink>}
			/>
		);
	const today = santiagoDate();
	return (
		<RowList>
			{drafts.map((draft) => {
				const date = santiagoDate(draft.updatedAt);
				const when =
					date === today
						? "hoy"
						: date === addDays(today, -1)
							? "ayer"
							: `el ${shortExpenseDate(date)}`;
				const visibility =
					draft.visibility === "private"
						? "Solo tú lo ves"
						: draft.isCreator
							? "Compartido con la casa"
							: `Compartido por ${draft.creatorName}`;
				return (
					<ListRow
						key={draft.id}
						href={expenseDraftPath(draft.id)}
						title={draft.name ?? "Sin nombre"}
						leading={<IconDisc icon={FilePenLine} />}
						description={
							<>
								<time title={draftEditedLabel(draft)} dateTime={draft.updatedAt}>
									Editado {when}
								</time>{" "}
								· {visibility}
							</>
						}
						amount={
							draft.amountMinor ? (
								formatMoney(draft.amountMinor)
							) : (
								<span className="text-ink-muted">Sin monto</span>
							)
						}
						status={
							draft.hasReceipt ? <span className="text-ink-muted">Con boleta</span> : undefined
						}
						chevron
					/>
				);
			})}
		</RowList>
	);
}
