import { DoorOpen } from "lucide-react";
import { SectionHeading } from "@/components/layout/page";
import { IconDisc, ListRow, RowList } from "@/components/ui/list-row";
import type { FormerHousehold } from "@/lib/types/departure";
import { formatExpenseDate } from "@/lib/util/format";
import { santiagoDay } from "@/lib/util/monthly-statement";

/** The only way back to a household someone left: their own remaining accounts, nothing else. */
export function FormerHouseholds({ households }: { households: FormerHousehold[] }) {
	if (!households.length) return null;
	return (
		<section aria-labelledby="former-households-title" className="mt-11">
			<SectionHeading id="former-households-title">Casas que dejaste</SectionHeading>
			<p className="text-ink-muted mt-1 mb-1.5">
				Ya no ves sus gastos, pero puedes revisar y pagar lo que quedó pendiente.
			</p>
			<RowList>
				{households.map(({ accessEndedAt, householdName, participantId, waitingCount }) => (
					<ListRow
						key={participantId}
						leading={<IconDisc icon={DoorOpen} />}
						chevron
						title={householdName}
						href={`/former/${encodeURIComponent(participantId)}`}
						description={
							accessEndedAt
								? `Sin acceso desde el ${formatExpenseDate(santiagoDay(accessEndedAt))}`
								: "Sin acceso"
						}
						status={
							waitingCount ? (
								<span className="text-pending">
									{waitingCount === 1
										? "1 propuesta por responder"
										: `${waitingCount} propuestas por responder`}
								</span>
							) : null
						}
					/>
				))}
			</RowList>
		</section>
	);
}
