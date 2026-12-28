export function splitAmount(amountMinor: number, participantCount: number): number[] {
	if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
		throw new RangeError("Amount must be a positive safe integer.");
	}
	if (!Number.isSafeInteger(participantCount) || participantCount <= 0) {
		throw new RangeError("Participant count must be a positive safe integer.");
	}
	const base = Math.floor(amountMinor / participantCount);
	const remainder = amountMinor % participantCount;
	return Array.from({ length: participantCount }, (_, index) => base + (index < remainder ? 1 : 0));
}

/**
 * Splits one receipt line and adds the result to `totals`. Leftover units go to whoever has been
 * allocated the least so far, so rounding spreads across the receipt instead of always landing on
 * the same participant.
 */
export function splitLine(
	amountMinor: number,
	participantIds: readonly string[],
	totals: Map<string, number>,
) {
	const recipients = [...participantIds].sort();
	const each = Math.floor(amountMinor / recipients.length);
	const extra = amountMinor % recipients.length;
	const extraRecipients = new Set(
		[...recipients]
			.sort((a, b) => (totals.get(a) ?? 0) - (totals.get(b) ?? 0) || (a < b ? -1 : 1))
			.slice(0, extra),
	);
	return recipients.map((participantId) => {
		const shareAmountMinor = each + Number(extraRecipients.has(participantId));
		totals.set(participantId, (totals.get(participantId) ?? 0) + shareAmountMinor);
		return { participantId, shareAmountMinor };
	});
}
