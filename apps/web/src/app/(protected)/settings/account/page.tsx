import type { Metadata } from "next";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { Page } from "@cuentala/ui/page";
import { AccountDeletion } from "@/components/settings/account-deletion";
import { EmailSettings } from "@/components/settings/email-settings";
import { PasswordSettings } from "@/components/settings/password-settings";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { SessionSettings } from "@/components/settings/session-settings";
import { SettingsFallback } from "@/components/settings/settings-fallback";
import { requireAccountPage } from "@/lib/auth/page";
import { getSessionPolicy } from "@/lib/auth/session-policy";
import { listDeletionEffects } from "@/lib/db/account-deletion";
import { listAccountSessions } from "@/lib/db/account-sessions";
import { findAppUserById } from "@/lib/db/users";
import { isAccountMailAvailable } from "@/lib/services/account-email";

export const metadata: Metadata = { title: "Tu cuenta" };
export default async function AccountPage() {
	const context = await requireAccountPage();
	const [accountResult, sessions, deletionEffects] = await Promise.all([
		findAppUserById(context.account.id),
		listAccountSessions(context.account.id, context.sessionId),
		listDeletionEffects(context.account.id),
	]);
	if (accountResult.err || !accountResult.val) throw new Error("Could not load the account.");
	const account = accountResult.val;
	return (
		<HouseholdMain
			className="settings-readable"
			accountId={context.account.id}
			householdId={context.kind === "household" ? context.membership.householdId : null}
		>
			<SettingsFallback />
			<Page title="Tu cuenta" back={{ href: "/settings", label: "Volver" }} width={680}>
				<div className="grid min-w-0 gap-11 leading-[1.4]">
					<ProfileSettings displayName={account.displayName} username={account.username} />
					<EmailSettings
						email={account.email}
						verified={account.emailVerified}
						mailAvailable={isAccountMailAvailable()}
					/>
					<PasswordSettings remembered={context.remembered} username={account.username} />
					<SessionSettings
						now={new Date().toISOString()}
						policy={getSessionPolicy()}
						sessions={sessions.ok ? sessions.val : null}
					/>
					<AccountDeletion households={deletionEffects.ok ? deletionEffects.val : null} />
				</div>
			</Page>
		</HouseholdMain>
	);
}
