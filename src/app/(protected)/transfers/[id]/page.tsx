import type { Metadata } from "next";
import { Page } from "@/components/layout/page";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { notFound } from "next/navigation";
import { TransferDetailView } from "@/components/transfers/transfer-detail";
import { requireHouseholdPage } from "@/lib/auth/page";
import { findTransferDetail } from "@/lib/db/transfer-history";

export const metadata: Metadata = { title: "Pago" };

/** What just happened, when the person arrives here after recording or applying. */
const NOTICES: Record<string, string> = {
	registrada: "Transferencia registrada.",
	"ya-registrada":
		"Esta transferencia ya estaba registrada. No registramos otra ni cambiamos su comprobante.",
};

export default async function TransferPage({
	params,
	searchParams,
}: {
	params: Promise<{ id: string }>;
	searchParams: Promise<{ aviso?: string | string[] }>;
}) {
	const { actor } = await requireHouseholdPage();
	const [{ id }, { aviso }] = await Promise.all([params, searchParams]);
	const result = await findTransferDetail(actor, id);
	if (result.err) throw new Error("Could not load transfer.");
	if (!result.val) notFound();
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page title={null} back={{ href: "/transfers", label: "Volver" }}>
				<TransferDetailView
					initialStatus={
						typeof aviso === "string" && Object.hasOwn(NOTICES, aviso)
							? { message: NOTICES[aviso], informational: aviso.startsWith("ya-") }
							: null
					}
					sent={result.val.debtorId === actor.participantId}
					transfer={result.val}
				/>
			</Page>
		</HouseholdMain>
	);
}
