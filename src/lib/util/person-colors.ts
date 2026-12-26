export type PersonColor = 1 | 2 | 3 | 4 | 5;
export type PersonColors = ReadonlyMap<string, PersonColor>;

// Use the full roster in household order, including people who have left.
export function personColors(viewerId: string, participantIds: Iterable<string>): PersonColors {
	const colors = new Map<string, PersonColor>([[viewerId, 1]]);
	for (const id of participantIds) {
		if (!colors.has(id)) colors.set(id, ((colors.size % 5) + 1) as PersonColor);
	}
	return colors;
}

export function personColor(colors: PersonColors, participantId: string) {
	const index = colors.get(participantId);
	return index ? `var(--person-${index})` : "var(--paper-strong)";
}
