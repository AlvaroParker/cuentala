import { splitLine } from "@cuentala/ui/split-amount";
import type { PersonId } from "./people";

export interface Product {
	id: string;
	name: string;
	amountMinor: number;
	/** Keeps people who left the house, so their choice is there if they return. */
	sharedBy: readonly PersonId[];
}

/** Who pays for a product today. Someone always has to, so it falls back to the whole house. */
export function sharers(product: Product, present: readonly PersonId[]) {
	const chosen = present.filter((id) => product.sharedBy.includes(id));
	return chosen.length ? chosen : present;
}

/** Someone new only shares what the whole house shares. */
export function welcome(product: Product, newcomer: PersonId, present: readonly PersonId[]) {
	if (sharers(product, present).length < present.length) return product;
	return { ...product, sharedBy: [...present, newcomer] };
}

/** Splits the receipt with the same rounding as the app. */
export function receiptShares(products: readonly Product[], present: readonly PersonId[]) {
	const shares = new Map<string, number>(present.map((id) => [id, 0]));
	for (const product of products) splitLine(product.amountMinor, sharers(product, present), shares);
	return shares;
}

export function togglePerson(product: Product, person: PersonId, present: readonly PersonId[]) {
	const current = sharers(product, present);
	const next = new Set([...product.sharedBy, ...current]);
	if (!current.includes(person)) next.add(person);
	else if (current.length > 1) next.delete(person);
	return { ...product, sharedBy: [...next] };
}
