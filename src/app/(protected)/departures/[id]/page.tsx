import { withoutDepartureNote } from "@/lib/util/participant-names";
import { Avatar } from "@/components/ui/avatar";
import { Page } from "@/components/layout/page";
import { DepartureDayForm } from "@/components/departures/departure-day-form";
import "@/components/departures/print-statement.css";
import type { Metadata } from "next";

import { notFound } from "next/navigation";
import { Agreements } from "@/components/departures/agreements";
import { Balances } from "@/components/departures/balances";
import { Charges } from "@/components/departures/charges";
import { DepartureFacts, departureSummary } from "@/components/departures/departure-facts";
import {
	FinalStatements,
	StatementDocument,
	statementKey,
} from "@/components/departures/final-statements";
import { Transfers } from "@/components/departures/transfers";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { requireHouseholdPage } from "@/lib/auth/page";
import { canManageHousehold } from "@/lib/const/roles";
import { getAccountsForMembers, getDepartureDetails } from "@/lib/db/departure-accounts";
import { findDeparture, listDepartureEvents } from "@/lib/db/departures";
import { listExpenseKinds } from "@/lib/db/expense-kinds";
import { getDatabase } from "@/lib/db/bindings";
import { findActiveParticipants } from "@/lib/db/participants";
import { findDepartureBill } from "@/lib/services/bill-expenses";
import { BillMonth } from "@/lib/types/household-bills";

export const metadata: Metadata = { title: "Salida de la casa" };

interface DeparturePageProps {
	params: Promise<{ id: string }>;
	/** The monthly bill someone came to prorate. */
	searchParams: Promise<{ month?: string; rule?: string; estado?: string }>;
}

/**
 * A departure as current members see it. Everyone can propose and answer; only the person who
 * leaves and the admins see all their remaining accounts and keep final statements.
 */
export default async function DeparturePage({ params, searchParams }: DeparturePageProps) {
	const { actor } = await requireHouseholdPage();
	const { householdId } = actor;
	const found = await findDeparture(householdId, (await params).id);
	if (found.err) throw new Error("Could not load the departure.");
	if (!found.val) notFound();
	const departure = found.val;
	const { participantId } = departure;
	const own = participantId === actor.participantId;
	const canManage = own || canManageHousehold(actor.householdRole);
	const standing = !departure.cancelledAt;
	const [details, shared, history, kinds, members] = await Promise.all([
		canManage ? getDepartureDetails(actor, departure) : null,
		canManage ? null : getAccountsForMembers(actor, participantId),
		canManage ? null : listDepartureEvents(departure.id),
		listExpenseKinds(householdId),
		findActiveParticipants(householdId),
	]);
	if (details?.err || shared?.err || history?.err || kinds.err || members.err)
		throw new Error("Could not load the departure.");
	const accounts = details?.val?.accounts ?? shared?.val;
	if (!accounts) notFound();
	const { charges, people } = accounts;
	const query = await searchParams;
	const billMonth = BillMonth.safeParse(query.month).data;
	const bill = standing
		? await findDepartureBill(actor, departure, query, charges, getDatabase())
		: null;
	const names = { people, subjectId: participantId, viewerId: actor.participantId };
	const scope = { departureId: departure.id, kind: "member" } as const;
	const subject = withoutDepartureNote(
		people.find((person) => person.id === participantId)?.name ?? "Alguien",
	);
	const statements = details?.val?.statements.filter((s) => s.departureId === departure.id) ?? [];
	if (query.estado) {
		const statement = statements.find((s) => statementKey(s) === query.estado);
		if (!statement || !details?.val) notFound();
		return (
			<HouseholdMain accountId={actor.userId} householdId={householdId}>
				<StatementDocument
					back={`/departures/${encodeURIComponent(departure.id)}`}
					accounts={details.val.accounts}
					names={names}
					statement={statement}
				/>
			</HouseholdMain>
		);
	}
	return (
		<HouseholdMain accountId={actor.userId} householdId={householdId}>
			<Page
				title={own ? "Tu salida de la casa" : `Salida de ${subject}`}
				leading={<Avatar size={64} participantId={participantId} name={subject} />}
				description={departureSummary(departure, departure.accessEndedAt)}
				back={{
					href: billMonth ? `/household/bills?month=${billMonth}` : "/departures",
					label: billMonth ? "Cuentas del mes" : "Volver",
				}}
				actions={
					canManage && standing && !departure.returned ? (
						<DepartureDayForm
							current={departure}
							modal
							people={[{ id: participantId, name: subject }]}
							viewerId={names.viewerId}
						/>
					) : undefined
				}
			>
				{!standing && (
					<p className="text-pending-strong mb-4 font-semibold">Esta salida se descartó.</p>
				)}
				<div className="grid items-start gap-8 [overflow-wrap:anywhere] md:grid-cols-[minmax(0,1fr)_320px] md:gap-9 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14">
					<div className="grid min-w-0 gap-11">
						{details?.val && (
							<Balances
								accounts={details.val.accounts}
								departureOn={departure.departureOn}
								linksExpenses
								names={names}
							/>
						)}
						<Charges
							bill={bill ?? undefined}
							charges={charges.filter((charge) => charge.departureId === departure.id)}
							defaultOthers={members.val.map((person) => person.id)}
							departure={standing ? departure : null}
							kinds={kinds.val.map(({ id, name }) => ({ id, name }))}
							names={names}
							people={people}
							scope={scope}
						/>
						{details?.val && (
							<>
								<Transfers names={names} transfers={details.val.accounts.transfers} />
								<Agreements
									agreements={details.val.accounts.agreements}
									left={departure.accessEndedAt !== null && !departure.returned}
									names={names}
								/>
							</>
						)}
					</div>
					<div className="grid min-w-0 gap-5">
						{details?.val && (
							<FinalStatements review={details.val.review} scope={scope} statements={statements} />
						)}
						<DepartureFacts
							accessEndedAt={departure.accessEndedAt}
							canManage={canManage}
							departure={departure}
							events={details?.val?.events ?? history?.val ?? []}
							former={false}
							names={names}
						/>
					</div>
				</div>
			</Page>
		</HouseholdMain>
	);
}
