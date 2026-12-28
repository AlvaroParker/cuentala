import { describe, expect, it } from "vitest";
import type { PersonId } from "@/lib/people";
import { type Product, receiptShares, sharers, togglePerson, welcome } from "@/lib/receipt";

const two: PersonId[] = ["cami", "nico"];
const three: PersonId[] = [...two, "vale"];
const bread: Product = {
	id: "pan",
	name: "Pan",
	amountMinor: 1000,
	sharedBy: three,
};
const beer: Product = { id: "cerveza", name: "Cerveza", amountMinor: 5490, sharedBy: ["nico"] };

describe("receipt demo", () => {
	it("charges each product to the people who shared it, without losing a peso", () => {
		const shares = receiptShares([bread, beer], three);
		expect(Object.fromEntries(shares)).toEqual({ cami: 334, nico: 5823, vale: 333 });
	});

	it("keeps at least one person on every product", () => {
		expect(sharers(togglePerson(beer, "nico", three), three)).toEqual(["nico"]);
		expect(sharers(togglePerson(beer, "cami", three), three)).toEqual(two);
	});

	it("adds new people only to what the whole house shares", () => {
		const four: PersonId[] = [...three, "seba"];
		const add = (product: Product) => sharers(welcome(product, "seba", three), four);
		expect(add(bread)).toEqual(four);
		expect(add(beer)).toEqual(["nico"]);
		// What counts is who shares it when they arrive, not who shared it at first.
		expect(add(togglePerson(bread, "cami", three))).toEqual(["nico", "vale"]);
		const shared = togglePerson(togglePerson(beer, "cami", three), "vale", three);
		expect(add(shared)).toEqual(four);
	});

	it("charges everyone while the only person who chose a product is away", () => {
		const product: Product = { ...beer, sharedBy: ["vale"] };
		expect(sharers(product, two)).toEqual(two);
		expect(sharers(togglePerson(product, "nico", two), two)).toEqual(["cami"]);
		expect(sharers(product, three)).toEqual(["vale"]);
	});
});
