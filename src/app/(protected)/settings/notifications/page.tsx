import type { Metadata } from "next";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { Page } from "@/components/layout/page";
import { NotificationSettings } from "@/components/settings/notification-settings";
import { requireHouseholdPage } from "@/lib/auth/page";
import { canManageHousehold } from "@/lib/const/roles";
import { getBindings } from "@/lib/db/bindings";
import { readNotificationSettings } from "@/lib/db/notification-settings";
import { getNoticeMailConfig } from "@/lib/email/household-notice";

export const metadata: Metadata = { title: "Avisos por correo" };

export default async function NotificationsPage() {
	const { actor, membership } = await requireHouseholdPage();
	const settings = await readNotificationSettings(actor);
	if (settings.err || !settings.val) throw new Error("Could not load notification settings.");

	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page
				title="Avisos por correo"
				back={{ href: "/settings", label: "Volver" }}
				description={`Como máximo un correo al día, y ninguno si no hay novedades. Valen solo para ${membership.householdName}.`}
			>
				<NotificationSettings
					canManage={canManageHousehold(actor.householdRole)}

					initialSettings={settings.val}
					mailAvailable={getNoticeMailConfig(getBindings()) !== null}
				/>
			</Page>
		</HouseholdMain>
	);
}
