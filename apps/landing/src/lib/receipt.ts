import { splitAmount } from "@cuentala/ui/split-amount";
import type { PersonId } from "./people";

export interface Product {
	id: string;
	name: string;
	amountMinor: number;
	sharedBy: readonly PersonId[];
}

/** Everyone who shared a product pays the same, and any leftover pesos go to the first ones. */
export function receiptShares(products: readonly Product[], people: readonly PersonId[]) {
	const shares = new Map<PersonId, number>(people.map((id) => [id, 0]));
	for (const { amountMinor, sharedBy } of products) {
		const amounts = splitAmount(amountMinor, sharedBy.length);
		sharedBy.forEach((id, i) => shares.set(id, (shares.get(id) ?? 0) + amounts[i]));
	}
	return shares;
}

export function togglePerson(product: Product, person: PersonId, people: readonly PersonId[]) {
	const next = people.filter((id) =>
		id === person ? !product.sharedBy.includes(id) : product.sharedBy.includes(id),
	);
	return next.length ? { ...product, sharedBy: next } : product;
}

/** New people join what the whole house shares. A product left without anyone goes back to everyone. */
export function changePeople(
	product: Product,
	before: readonly PersonId[],
	after: readonly PersonId[],
) {
	const shared = before.every((id) => product.sharedBy.includes(id));
	const next = shared ? after : after.filter((id) => product.sharedBy.includes(id));
	return { ...product, sharedBy: next.length ? next : after };
}
