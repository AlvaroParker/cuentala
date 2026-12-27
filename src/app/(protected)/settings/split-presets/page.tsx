import type { Metadata } from "next";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { redirect } from "next/navigation";
import { PresetManagement } from "@/components/settings/preset-management";
import { requireHouseholdPage } from "@/lib/auth/page";
import { canManageHousehold } from "@/lib/const/roles";
import { listExpenseKinds } from "@/lib/db/expense-kinds";
import { readPresetCatalog } from "@/lib/db/split-presets";

export const metadata: Metadata = { title: "Divisiones guardadas" };

export default async function PresetsPage() {
	const { actor } = await requireHouseholdPage();
	if (!canManageHousehold(actor.householdRole)) redirect("/settings");
	const [catalog, kinds] = await Promise.all([
		readPresetCatalog(actor),
		listExpenseKinds(actor.householdId),
	]);
	if (catalog.err || kinds.err) throw new Error("Could not load split presets.");
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<PresetManagement catalog={catalog.val} kinds={kinds.val} />
		</HouseholdMain>
	);
}
