import { shortDate } from "@/components/payments/short-date";
import { santiagoDate } from "@/lib/util/calendar";
import type { ExpenseDraftSummary } from "@/lib/types/expense-draft";

export const UNNAMED_DRAFT = "Gasto sin nombre";

const editedAt = new Intl.DateTimeFormat("es-CL", {
	hour: "2-digit",
	hour12: false,
	minute: "2-digit",
	timeZone: "America/Santiago",
});

export function draftEditedLabel({
	updatedAt,
	updatedByName,
}: Pick<ExpenseDraftSummary, "updatedAt" | "updatedByName">): string {
	return `Editado por ${updatedByName} el ${shortDate(santiagoDate(updatedAt))}, ${editedAt.format(new Date(updatedAt))}`;
}
