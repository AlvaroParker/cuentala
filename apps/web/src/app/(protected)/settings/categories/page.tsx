import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { ExpenseKindManagement } from "@/components/settings/expense-kind-management";
import { requireHouseholdPage } from "@/lib/auth/page";
import { canManageHousehold } from "@/lib/const/roles";
import { listExpenseKinds } from "@/lib/db/expense-kinds";

export const metadata: Metadata = { title: "Categorías" };

export default async function CategoriesPage() {
	const { actor } = await requireHouseholdPage();
	if (!canManageHousehold(actor.householdRole)) redirect("/settings");
	const result = await listExpenseKinds(actor.householdId);
	if (result.err) throw new Error("Could not load expense kinds.");

	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<ExpenseKindManagement initialKinds={result.val} />
		</HouseholdMain>
	);
}
