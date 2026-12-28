import type { Metadata } from "next";
import { Page, SectionHeading } from "@/components/layout/page";
import { Avatar } from "@/components/ui/avatar";
import { RowList, ListRow } from "@/components/ui/list-row";
import { Panel } from "@/components/ui/panel";
import { DepartureDayForm } from "@/components/departures/departure-day-form";

import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { requireHouseholdPage } from "@/lib/auth/page";
import { canManageHousehold } from "@/lib/const/roles";
import { listDeparturePeople, listDepartures } from "@/lib/db/departures";
import { participantNames, withoutDepartureNote } from "@/lib/util/participant-names";
import { shortDate } from "@/components/payments/short-date";
import { formatExpenseDate } from "@/lib/util/format";
import { santiagoDay } from "@/lib/util/monthly-statement";

export const metadata: Metadata = { title: "Salidas de la casa" };

export default async function DeparturesPage() {
	const { actor } = await requireHouseholdPage();
	const [departures, people] = await Promise.all([
		listDepartures(actor.householdId),
		listDeparturePeople(actor.householdId),
	]);
	if (departures.err || people.err) throw new Error("Could not load departures.");
	// The roster is already sorted within each group of current and former members.
	const labels = participantNames(
		people.val.map((person, sortOrder) => ({ ...person, sortOrder, slug: person.id })),
	);
	const stated = new Set(
		departures.val.filter(({ returned }) => !returned).map(({ participantId }) => participantId),
	);
	const admin = canManageHousehold(actor.householdRole);
	const available = people.val
		.filter(({ id }) => !stated.has(id) && (admin || id === actor.participantId))
		// Your own departure is the likeliest one, so it starts selected.
		.sort((a, b) => Number(b.id === actor.participantId) - Number(a.id === actor.participantId));
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page
				title="Salidas de la casa"
				back={{ href: "/settings", label: "Volver" }}
				description="El último día de alguien sirve para repartir las cuentas que faltan y dejar escrito lo pendiente. No le quita el acceso ni cambia lo que ya está registrado."
			>
				<div className="grid items-start gap-8 md:grid-cols-2 md:gap-9 lg:gap-14">
					{departures.val.length ? (
						<RowList>
							{departures.val.map(({ accessEndedAt, departureOn, id, participantId, returned }) => {
								const name = withoutDepartureNote(labels.get(participantId) ?? "Alguien");
								return (
									<ListRow
										key={id}
										href={`/departures/${encodeURIComponent(id)}`}
										chevron
										leading={<Avatar size={48} participantId={participantId} name={name} />}
										title={name + (participantId === actor.participantId ? " (tú)" : "")}
										description={`Último día: ${formatExpenseDate(departureOn)} · ${returned ? "Volvió a entrar" : accessEndedAt ? `Sin acceso desde el ${shortDate(santiagoDay(accessEndedAt))}` : "Todavía tiene acceso"}`}
									/>
								);
							})}
						</RowList>
					) : null}
					{available.length ? (
						<Panel role="region" aria-labelledby="new-departure-title">
							<SectionHeading id="new-departure-title">
								{available.length === 1 && available[0].id === actor.participantId
									? "¿Te vas de la casa?"
									: "¿Alguien deja la casa?"}
							</SectionHeading>
							<div className="mt-3">
								<DepartureDayForm
									opensDeparture
									people={available.map(({ id, name }) => ({
										id,
										name: labels.get(id) ?? name,
									}))}
									viewerId={actor.participantId}
								/>
							</div>
						</Panel>
					) : null}
				</div>
			</Page>
		</HouseholdMain>
	);
}
