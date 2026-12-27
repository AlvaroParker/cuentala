import { Suspense } from "react";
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
import { getMonthlyBudget } from "@/lib/db/monthly-budgets";
import { getSettlementSimulation } from "@/lib/db/settlement-simulation";
import type { SessionActor } from "@/lib/types/actor";
import { santiagoDate } from "@/lib/util/calendar";
import { formatCount, formatMoney } from "@/lib/util/format";
import { participantNames } from "@/lib/util/participant-names";

export const metadata: Metadata = { title: "Casa" };

// The household budget already includes every bill and its provider payment.
type MonthReport = ReturnType<typeof getMonthlyBudget>;

async function BillsSummary({ report }: { report: MonthReport }) {
	const result = await report;
	if (result.err || !result.val) return null;
	const pending = result.val.commitments.filter((bill) => !bill.paidOn).length;
	return formatCount(pending, "cuenta por pagar", "cuentas por pagar");
}

async function BudgetSummary({ report }: { report: MonthReport }) {
	const result = await report;
	if (result.err || !result.val) return null;
	const { totals, categories, otherCurrencyCount } = result.val;
	const limits = categories.flatMap((category) =>
		category.limitMinor === null ? [] : [category.limitMinor],
	);
	const total = limits.reduce((sum, limit) => sum + BigInt(limit), 0n);
	const projection = formatMoney(totals.projectedMinor);
	if (totals.incomplete || otherCurrencyCount) return "Cierre parcial de " + projection;
	return limits.length ? projection + " de " + formatMoney(total) : projection;
}

async function SettlementSummary({ actor }: { actor: SessionActor }) {
	const result = await getSettlementSimulation(actor);
	if (result.err || !result.val) return null;
	const { plan, agreements } = result.val;
	if (
		agreements.some(
			(a) =>
				a.kind === "offset" &&
				a.payerId === actor.participantId &&
				a.approvedAt &&
				!a.closedAt &&
				!a.appliedAt,
		)
	)
		return "Hay una transferencia por revisar";
	if (!plan) return null;
	const offers = [
		...plan.offsets,
		...plan.transfers.flatMap((t) => t.paths.filter((path) => path.shareIds.length > 1)),
	];
	if (!offers.length) return "Lo más simple es pagar directo";
	const mine = offers.filter((offer) =>
		offer.requiredAgreementParticipantIds.includes(actor.participantId),
	);
	if (mine.some((o) => o.agreementId || o.blocked === "open")) return "Hay propuestas por revisar";
	if (mine.some((o) => o.blocked)) return null;
	const outgoing = plan.transfers.filter((t) => t.debtorId === actor.participantId);
	if (!mine.length) return "Hay opciones para la casa";
	if (!outgoing.length) {
		const incoming = plan.transfers
			.filter((t) => t.creditorId === actor.participantId)
			.reduce((sum, t) => sum + t.amountMinor, 0);
		return incoming
			? "Podrías recibir " + formatMoney(incoming)
			: "Podrías quedar sin pagos pendientes";
	}
	return "Podrías pagar " + formatMoney(outgoing.reduce((sum, t) => sum + t.amountMinor, 0));
}

async function InformationSummary({ householdId }: { householdId: string }) {
	const items = await listHouseholdInformation(householdId);
	if (items.err) return null;
	const titles = items.val.map((item) => item.title);
	return titles.length > 3 ? titles.length + " datos" : new Intl.ListFormat("es-CL").format(titles);
}

async function Members({
	householdId,
	participantId,
}: Pick<SessionActor, "householdId" | "participantId">) {
	const [people, members] = await Promise.all([
		findActiveParticipants(householdId),
		listHouseholdMembers(householdId),
	]);
	if (people.err || members.err) throw new Error("Could not load household members.");
	const names = participantNames(people.val);
	const admins = new Set(
		members.val.filter((m) => canManageHousehold(m.role)).map((m) => m.participantId),
	);
	return (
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
	);
}

export default async function HouseholdPage() {
	const { actor, membership } = await requireHouseholdPage();
	const { householdId, participantId } = actor;
	const report = getMonthlyBudget(actor, { month: santiagoDate().slice(0, 7), scope: "household" });
	const links = [
		{
			title: "Cuentas del mes",
			href: "/household/bills",
			icon: ReceiptText,
			description: <BillsSummary report={report} />,
		},
		{
			title: "Presupuesto",
			href: "/household/budgets?scope=household",
			icon: Wallet,
			description: <BudgetSummary report={report} />,
		},
		{
			title: "Simplificar deudas",
			href: "/settlements",
			icon: Handshake,
			description: <SettlementSummary actor={actor} />,
		},
		{
			title: "Datos de la casa",
			href: "/household/information",
			icon: BookOpen,
			description: <InformationSummary householdId={householdId} />,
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
										<span className="block min-h-[1.3em] text-[.9375rem] max-[340px]:min-h-[2.6em]">
											<Suspense fallback={null}>{description}</Suspense>
										</span>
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
						<Suspense fallback={<div className="mt-2 min-h-[68px]" aria-busy="true" />}>
							<Members householdId={householdId} participantId={participantId} />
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
						</Suspense>
					</section>
				</div>
			</Page>
		</HouseholdMain>
	);
}
