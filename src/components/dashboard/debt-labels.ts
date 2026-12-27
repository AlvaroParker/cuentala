import type { SettlementSimulation } from "@/lib/db/settlement-simulation";
import type { PersonalDebtByParticipant } from "@/lib/types/dashboard";
import type { Simplification } from "./personal-debt-overview";

/** The plan and the personal totals are parallel reads. Don't describe a different balance. */
export function debtLabels(
	simulation: SettlementSimulation,
	viewerId: string,
	debts: PersonalDebtByParticipant[],
) {
	const outgoing = new Map<string, Map<string, string>>();
	const incoming = new Map<string, Map<string, string>>();
	for (const d of simulation.debts) {
		if (d.currency !== "CLP") continue;
		const mine = d.debtorId === viewerId;
		if (!mine && d.creditorId !== viewerId) continue;
		const byPerson = mine ? outgoing : incoming;
		const id = mine ? d.creditorId : d.debtorId;
		const purchases = byPerson.get(id) ?? new Map<string, string>();
		purchases.set(d.expenseId, d.expenseName);
		byPerson.set(id, purchases);
	}
	const names = (purchases: Map<string, string> | undefined, count: number) =>
		purchases && purchases.size === count && count <= 2
			? [...purchases.values()].join(" y ")
			: undefined;
	return Object.fromEntries(
		debts.map((d) => [
			d.participant.id,
			{
				owed: names(outgoing.get(d.participant.id), d.amountOwedExpenseCount),
				due: names(incoming.get(d.participant.id), d.amountDueToMeExpenseCount),
			},
		]),
	);
}

/** An agreement already in progress takes precedence over a hypothetical payment. */
export function simplification(
	simulation: SettlementSimulation,
	viewerId: string,
	debt?: PersonalDebtByParticipant,
): Simplification | undefined {
	if (!simulation.plan || !debt || debt.unsupportedCurrency) return;
	const creditorId = debt.participant.id;
	const direct = simulation.debts.filter(
		(d) => d.debtorId === viewerId && d.creditorId === creditorId,
	);
	if (direct.reduce((sum, d) => sum + d.remainingMinor, 0) !== debt.amountOwedMinor) return;
	const shares = new Set(direct.map((d) => d.shareId));
	const offers = [...simulation.plan.offsets, ...simulation.plan.transfers.flatMap((t) => t.paths)];
	const open = offers.find((p) => p.agreementId && p.shareIds.some((id) => shares.has(id)));
	if (open?.agreementId) return { agreementId: open.agreementId };
	// A single transfer through the viewer can only be described this way for a two-hop path.
	for (const transfer of simulation.plan.transfers) {
		if (transfer.creditorId !== creditorId || transfer.debtorId === viewerId) continue;
		const from = simulation.names.get(transfer.debtorId);
		const paths = transfer.paths.filter(
			(p) => p.shareIds.length === 2 && shares.has(p.shareIds[1]) && !p.blocked && !p.agreementId,
		);
		const reduction = paths.reduce((sum, p) => sum + p.amountMinor, 0);
		if (from && reduction > 0 && reduction <= debt.amountOwedMinor)
			return { from, remainingMinor: debt.amountOwedMinor - reduction };
	}
}
