import "server-only";

import { getDatabase } from "@/lib/db/bindings";
import { readOutstandingDebts } from "@/lib/db/expense-audit";
import { readParticipantNames } from "@/lib/db/participants";
import { safeDbCall } from "@/lib/db/safe-db-call";
import type { HouseholdMembership } from "@/lib/types/household";
import { formatMoney } from "@/lib/util/format";

/** Only the outgoing, still-open CLP balances of this membership reach the browser. */
export async function leaveDebts({ householdId, participantId }: HouseholdMembership) {
	const result = await safeDbCall(async () => {
		const db = getDatabase();
		const debts = (await readOutstandingDebts(db, householdId)).filter(
			(debt) => debt.fromId === participantId,
		);
		if (!debts.length) return null;
		const names = await readParticipantNames(db, householdId);
		return debts
			.map(
				(debt) =>
					`Le debes ${formatMoney(debt.amountMinor)} a ${names.participants.get(debt.toId) ?? "otra persona"}.`,
			)
			.join(" ");
	});
	return result.ok
		? result.val
		: "No pudimos revisar lo que debes en esta casa. Revísalo antes de salir.";
}
