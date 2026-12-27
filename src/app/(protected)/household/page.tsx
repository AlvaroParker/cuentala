import type { Metadata } from "next";
import { BookOpen, Handshake, ReceiptText, UserPlus, Wallet } from "lucide-react";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { Page, SectionHeading } from "@/components/layout/page";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { IconDisc, ListRow, RowList } from "@/components/ui/list-row";
import { requireHouseholdPage } from "@/lib/auth/page";
import { canManageHousehold } from "@/lib/const/roles";
import { listHouseholdInformation } from "@/lib/db/household-information";
import { listHouseholdMembers } from "@/lib/db/households";
import { findActiveParticipants } from "@/lib/db/participants";
import { pendingRedirect } from "@/lib/db/settlements";
import { participantNames } from "@/lib/util/participant-names";

export const metadata: Metadata = { title: "Casa" };

export default async function HouseholdPage() {
	const { actor, membership } = await requireHouseholdPage();
	const { householdId, participantId } = actor;
	const [people, members, items, transfer] = await Promise.all([
		findActiveParticipants(householdId),
		listHouseholdMembers(householdId),
		listHouseholdInformation(householdId),
		pendingRedirect(actor),
	]);
	if (people.err || members.err) throw new Error("Could not load household members.");
	const names = participantNames(people.val);
	const admins = new Set(
		members.val.filter((m) => canManageHousehold(m.role)).map((m) => m.participantId),
	);
	const titles = items.ok ? items.val.map((item) => item.title) : [];
	const links = [
		{ title: "Cuentas del mes", href: "/household/bills", icon: ReceiptText },
		{ title: "Presupuesto", href: "/household/budgets", icon: Wallet },
		{
			title: "Simplificar deudas",
			href: "/settlements",
			icon: Handshake,
			description: transfer ? "Hay una transferencia por confirmar" : undefined,
		},
		{
			title: "Datos de la casa",
			href: "/household/information",
			icon: BookOpen,
			description:
				titles.length > 3
					? titles.length + " datos"
					: new Intl.ListFormat("es-CL").format(titles) || undefined,
		},
	];
	return (
		<HouseholdMain accountId={actor.userId} householdId={householdId}>
			<Page title={membership.householdName}>
				<div className="grid gap-8 md:grid-cols-2 md:gap-9 lg:gap-14">
					<section>
						<SectionHeading>Este mes</SectionHeading>
						<RowList className="mt-2 border-b-0">
							{links.map(({ title, href, icon, description }) => (
								<ListRow
									key={href}
									href={href}
									title={title}
									description={
										description && <span className="text-[.9375rem]">{description}</span>
									}
									leading={<IconDisc size={46} icon={icon} tone="blush" />}
									chevron
									className="gap-3.5 py-[17px] text-[1.0625rem]"
								/>
							))}
						</RowList>
					</section>
					<section>
						<SectionHeading>Quienes viven aquí</SectionHeading>
						<RowList className="mt-2 border-b-0">
							{people.val
								.toSorted((a, b) => Number(b.id === participantId) - Number(a.id === participantId))
								.map(({ id }) => {
									const name = names.get(id)!;
									return (
										<ListRow
											key={id}
											title={name + (id === participantId ? " (tú)" : "")}
											leading={<Avatar participantId={id} name={name} />}
											className="py-3"
											status={
												<span className="text-ink-muted font-normal">
													{admins.has(id) ? "Administra" : "Integrante"}
												</span>
											}
										/>
									);
								})}
						</RowList>
						{canManageHousehold(actor.householdRole) && (
							<ButtonLink
								variant="secondary"
								className="mt-4"
								href="/settings/users#household-invitations-title"
							>
								<UserPlus size={18} aria-hidden />
								Invitar personas
							</ButtonLink>
						)}
					</section>
				</div>
			</Page>
		</HouseholdMain>
	);
}
