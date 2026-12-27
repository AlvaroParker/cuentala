import { Disclosure } from "@/components/ui/disclosure";
import { Page } from "@/components/layout/page";
import { PersonColorProvider } from "@/components/ui/avatar";
import { personColors } from "@/lib/util/person-colors";
import "@/components/departures/print-statement.css";
import type { Metadata } from "next";

import { notFound } from "next/navigation";
import { Agreements } from "@/components/departures/agreements";
import { Balances, FormerPayments } from "@/components/departures/balances";
import { Charges } from "@/components/departures/charges";
import { DepartureFacts } from "@/components/departures/departure-facts";
import {
	FinalStatements,
	StatementDocument,
	statementKey,
} from "@/components/departures/final-statements";
import { Transfers } from "@/components/departures/transfers";
import { RedirectPayment } from "@/components/settlements/redirect-payment";
import { requireAccountPage } from "@/lib/auth/page";
import { getDepartureDetails } from "@/lib/db/departure-accounts";
import { getRedirectReview } from "@/lib/db/redirect-payment";
import { findCurrentDeparture, findFormerActor } from "@/lib/db/departures";
import { santiagoDay } from "@/lib/util/monthly-statement";

export const metadata: Metadata = { title: "Tu cuenta al salir" };

interface FormerPageProps {
	params: Promise<{ participantId: string }>;
	searchParams: Promise<{ estado?: string }>;
}

/**
 * Everything someone who left can still see of a household: what is open between them and others,
 * and how to settle it. Their id has to match the signed-in account on every request.
 */
export default async function FormerPage({ params, searchParams }: FormerPageProps) {
	const { account } = await requireAccountPage();
	const found = await findFormerActor(account.id, (await params).participantId);
	if (found.err) throw new Error("Could not load the former membership.");
	if (!found.val) notFound();
	const actor = found.val;
	const { accessEndedAt, householdId, householdName, participantId } = actor;
	const current = await findCurrentDeparture(householdId, participantId);
	if (current.err) throw new Error("Could not load the departure.");
	const departure = current.val;
	const details = await getDepartureDetails(actor, departure);
	if (details.err) throw new Error("Could not load the remaining accounts.");
	if (!details.val) notFound();
	const { accounts, events, review, statements } = details.val;
	const { agreements, charges, people, transfers } = accounts;
	const names = { people, subjectId: participantId, viewerId: participantId };
	const scope = { kind: "former", participantId } as const;
	const { estado } = await searchParams;
	if (estado) {
		const statement = statements.find((s) => statementKey(s) === estado);
		if (!statement) notFound();
		return (
			<main>
				<StatementDocument
					accounts={accounts}
					names={names}
					statement={statement}
					back={`/former/${encodeURIComponent(participantId)}`}
				/>
			</main>
		);
	}
	// An approved redirect no longer applies after leaving. The sender may already have
	// sent the money, so they still need to review it before paying either recipient.
	const pending = await Promise.all(
		agreements.map(async (a) => {
			if (
				a.status !== "stale" ||
				a.payment?.payerId !== participantId ||
				a.people.some((p) => !p.agreedAt)
			)
				return null;
			const payment = await getRedirectReview(actor, a.id);
			if (!payment) return null;
			const recipient =
				a.people.find((p) => p.id === a.payment!.recipientId)?.name ?? "quien recibía el pago";
			return (
				<RedirectPayment
					key={a.id}
					id={a.id}
					formerParticipantId={participantId}
					amountMinor={a.payment.amountMinor}
					recipient={recipient}
					review={payment}
					terms={[]}
					today={santiagoDay(new Date())}
				/>
			);
		}),
	);
	return (
		<main>
			<PersonColorProvider
				colors={personColors(
					participantId,
					people.map((person) => person.id),
				)}
			>
				<Page
					back={{ href: "/households", label: "Volver" }}
					title={`Tu cuenta en ${householdName}`}
					description="Ya no tienes acceso a la casa. Aquí solo ves lo que hay entre tú y cada persona."
				>
					{pending}
					<div className="grid items-start gap-8 [overflow-wrap:anywhere] md:grid-cols-[minmax(0,1fr)_320px] md:gap-9 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14">
						<div className="grid min-w-0 gap-9">
							<Balances
								accounts={accounts}
								departureOn={departure?.departureOn ?? null}
								linksExpenses={false}
								names={names}
							/>
							<Charges
								charges={charges}
								defaultOthers={people.filter(({ canAgree }) => canAgree).map(({ id }) => id)}
								departure={departure}
								kinds={[]}
								names={names}
								people={people}
								scope={scope}
							/>
							<Transfers names={names} participantId={participantId} transfers={transfers} />
							<Agreements
								agreements={agreements}
								left
								names={names}
								participantId={participantId}
							/>
						</div>
						<div className="grid min-w-0 gap-5">
							<FormerPayments accounts={accounts} names={names} maxDay={santiagoDay(new Date())} />
							<FinalStatements
								names={names}
								review={review}
								scope={scope}
								statements={statements}
							/>
							<Disclosure summary="Sobre tu salida">
								<DepartureFacts
									accessEndedAt={accessEndedAt}
									canManage
									departure={departure}
									events={events}
									former
									names={names}
								/>
							</Disclosure>
						</div>
					</div>
				</Page>
			</PersonColorProvider>
		</main>
	);
}
