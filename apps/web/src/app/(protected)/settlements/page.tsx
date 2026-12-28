import { Page } from "@/components/layout/page";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { SettlementSimulationView } from "@/components/settlements/settlement-simulation";
import { AgreementHistory } from "@/components/settlements/agreement-history";
import { StatementContents } from "@/components/statements/statement-position";
import { requireHouseholdPage } from "@/lib/auth/page";
import { getSettlementSimulation } from "@/lib/db/settlement-simulation";

export const metadata: Metadata = { title: "Simplificar deudas" };

export default async function SettlementsPage() {
	const { actor } = await requireHouseholdPage();
	const result = await getSettlementSimulation(actor);
	if (result.err) throw new Error("Could not load settlement simulation.");
	if (!result.val) redirect("/households");
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page
				title="Simplificar deudas"
				back={{ href: "/household", label: "Volver" }}
				className="[overflow-wrap:anywhere] max-md:[&_a]:scroll-mb-28 max-md:[&_summary]:scroll-mb-28"
			>
				<StatementContents label="Detalle de la simulación">
					<SettlementSimulationView simulation={result.val} viewerId={actor.participantId} />
				</StatementContents>
				<AgreementHistory
					agreements={result.val.agreements}
					names={result.val.names}
					viewerId={actor.participantId}
				/>
			</Page>
		</HouseholdMain>
	);
}
