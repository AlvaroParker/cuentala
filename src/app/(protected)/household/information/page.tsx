import type { Metadata } from "next";
import { HouseholdInformationDirectory } from "@/components/household/household-information-directory";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { requireHouseholdPage } from "@/lib/auth/page";
import { canManageHousehold } from "@/lib/const/roles";
import { listHouseholdInformation } from "@/lib/db/household-information";

export const metadata: Metadata = { title: "Datos de la casa" };

export default async function InformationPage() {
	const { actor } = await requireHouseholdPage();
	const result = await listHouseholdInformation(actor.householdId);
	if (result.err) throw new Error("Could not load household information.");
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<HouseholdInformationDirectory
				key={actor.householdId}
				canManage={canManageHousehold(actor.householdRole)}
				initialItems={result.val}
			/>
		</HouseholdMain>
	);
}
