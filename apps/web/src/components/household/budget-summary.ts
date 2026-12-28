import type { BudgetCategory, BudgetReport } from "@/lib/types/monthly-budgets";
import { formatMoney } from "@/lib/util/format";

export function budgetSummary({
	categories,
	totals,
	otherCurrencyCount,
}: {
	categories: Pick<BudgetCategory, "limitMinor" | "projectedMinor">[];
	totals: Pick<BudgetReport["totals"], "incomplete" | "projectedMinor">;
	otherCurrencyCount: number;
}) {
	if (totals.incomplete || otherCurrencyCount)
		return "Cierre parcial de " + formatMoney(totals.projectedMinor);

	let limit: bigint | null = null;
	let projected = 0;
	for (const { limitMinor, projectedMinor } of categories) {
		if (limitMinor === null) continue;
		limit = (limit ?? 0n) + BigInt(limitMinor);
		projected += projectedMinor;
	}
	if (limit === null) return formatMoney(totals.projectedMinor);
	// The report total also includes bills without a category.
	const scope = projected < totals.projectedMinor ? " en categorías con límite" : "";
	return `${formatMoney(projected)} de ${formatMoney(limit)}${scope}`;
}
