import type { Metadata } from "next";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { Page } from "@/components/layout/page";
import { ConnectedApplications } from "@/components/settings/connected-applications";
import { ExportSettings } from "@/components/settings/export-settings";
import { SettingsFallback } from "@/components/settings/settings-fallback";
import { requireAccountPage } from "@/lib/auth/page";
import { canManageHousehold } from "@/lib/const/roles";
import { santiagoDate } from "@/lib/util/calendar";
import { listOAuthGrantsForUser } from "@/lib/db/oauth";

export const metadata: Metadata = { title: "Asistentes de IA y exportación" };
export default async function DataPage() {
	const context = await requireAccountPage();
	const membership = context.kind === "household" ? context.membership : null;
	const grants = await listOAuthGrantsForUser(context.account.id);
	return (
		<HouseholdMain
			className="settings-readable"
			accountId={context.account.id}
			householdId={membership?.householdId ?? null}
		>
			<SettingsFallback />
			<Page
				title={
					<span tabIndex={-1} id="connected-apps-title">
						Asistentes de IA
					</span>
				}
				description="Estas aplicaciones pueden ver o anotar cosas por ti, según lo que aprobaste."
				back={{ href: "/settings", label: "Volver" }}
				width={680}
			>
				<div className="grid min-w-0 gap-11 leading-[1.4]">
					<ConnectedApplications
						key={context.sessionId}
						today={santiagoDate()}
						initialGrants={grants.ok ? grants.val : null}
					/>
					{membership && (
						<ExportSettings
							canManage={canManageHousehold(membership.role)}
							householdName={membership.householdName}
							key={membership.participantId + membership.role}
						/>
					)}
				</div>
			</Page>
		</HouseholdMain>
	);
}
