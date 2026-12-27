import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { HouseholdInvitations } from "@/components/settings/household-invitations";
import { UserManagement } from "@/components/settings/user-management";
import { requireHouseholdPage } from "@/lib/auth/page";
import { canManageHousehold } from "@/lib/const/roles";
import { listHouseholdMembers, listPendingInvitations } from "@/lib/db/households";

export const metadata: Metadata = { title: "Personas y accesos" };

export default async function UsersPage() {
	const { actor, membership } = await requireHouseholdPage();
	if (!canManageHousehold(actor.householdRole)) redirect("/settings");
	const [users, invitations] = await Promise.all([
		listHouseholdMembers(actor.householdId),
		listPendingInvitations(actor.householdId),
	]);
	if (users.err || invitations.err) throw new Error("Could not load users.");

	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<HouseholdInvitations
				initialInvitations={invitations.val}
				householdName={membership.householdName}
			>
				<UserManagement
					currentUserId={actor.userId}
					householdName={membership.householdName}
					initialUsers={users.val}
				/>
			</HouseholdInvitations>
		</HouseholdMain>
	);
}
