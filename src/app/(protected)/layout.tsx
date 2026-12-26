import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { HouseholdTabSync } from "@/components/layout/household-tab-sync";
import { StatementPositionScope } from "@/components/statements/statement-position";
import { TransferDraftScope } from "@/components/transfers/transfer-draft";
import { PersonColorProvider } from "@/components/ui/avatar";
import { ACCOUNT_META_NAME } from "@/lib/api/household-header";
import { getPageContext } from "@/lib/auth/page";
import { getDatabase } from "@/lib/db/bindings";
import { readParticipantNames } from "@/lib/db/participants";
import { personColors } from "@/lib/util/person-colors";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
	const context = await getPageContext();
	if (context.kind === "anonymous") redirect("/login");
	const membership = context.kind === "household" ? context.membership : null;
	const colors = membership
		? personColors(
				membership.participantId,
				(await readParticipantNames(getDatabase(), membership.householdId)).participants.keys(),
			)
		: new Map();
	return (
		<HouseholdTabSync accountId={context.account.id} householdId={membership?.householdId ?? null}>
			<PersonColorProvider colors={colors}>
				<AppShell
					key={context.account.id}
					membership={membership}
					membershipCount={context.kind === "no_household" ? 0 : context.memberships.length}
					user={context.account}
				>
					<meta content={context.account.id} name={ACCOUNT_META_NAME} />
					<TransferDraftScope>
						<StatementPositionScope>{children}</StatementPositionScope>
					</TransferDraftScope>
				</AppShell>
			</PersonColorProvider>
		</HouseholdTabSync>
	);
}
