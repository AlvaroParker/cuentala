import type { Metadata } from "next";
import { MonthlyBudgets } from "@/components/household/monthly-budgets";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { requireHouseholdPage } from "@/lib/auth/page";
import { canManageHousehold } from "@/lib/const/roles";
import { listExpenseKinds } from "@/lib/db/expense-kinds";
import { getMonthlyBudget } from "@/lib/db/monthly-budgets";
import { BillMonth, santiagoDate } from "@/lib/types/household-bills";

export const metadata: Metadata = { title: "Presupuesto" };

export default async function BudgetsPage({
	searchParams,
}: {
	searchParams: Promise<{ month?: string; scope?: string }>;
}) {
	const { actor } = await requireHouseholdPage();
	const params = await searchParams;
	const now = new Date();
	const month = BillMonth.safeParse(params.month).data ?? santiagoDate(now).slice(0, 7);
	const scope = params.scope === "household" ? "household" : "personal";
	const [report, kinds] = await Promise.all([
		getMonthlyBudget(actor, { month, scope }, undefined, now),
		listExpenseKinds(actor.householdId),
	]);
	if (report.err || !report.val) throw new Error("Could not load monthly budgets.");
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<MonthlyBudgets
				icons={Object.fromEntries(kinds.ok ? kinds.val.map((k) => [k.id, k.iconKey]) : [])}
				key={actor.participantId + month + scope}
				report={report.val}
				canEdit={scope === "personal" || canManageHousehold(actor.householdRole)}
			/>
		</HouseholdMain>
	);
}
