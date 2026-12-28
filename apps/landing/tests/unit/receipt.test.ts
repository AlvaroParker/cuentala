import { describe, expect, it } from "vitest";
import type { PersonId } from "@/lib/people";
import { changePeople, type Product, receiptShares, togglePerson } from "@/lib/receipt";

const three: PersonId[] = ["cami", "nico", "vale"];
const bread: Product = { id: "pan", name: "Pan", amountMinor: 1000, sharedBy: three };
const beer: Product = { id: "cerveza", name: "Cerveza", amountMinor: 5490, sharedBy: ["nico"] };

describe("receipt demo", () => {
	it("charges each product to the people who shared it, without losing a peso", () => {
		const shares = receiptShares([bread, beer], three);
		expect(Object.fromEntries(shares)).toEqual({ cami: 334, nico: 5823, vale: 333 });
	});

	it("keeps at least one person on every product", () => {
		expect(togglePerson(beer, "nico", three).sharedBy).toEqual(["nico"]);
		expect(togglePerson(beer, "cami", three).sharedBy).toEqual(["cami", "nico"]);
	});

	it("adds new people only to what the whole house shares", () => {
		const four: PersonId[] = [...three, "seba"];
		expect(changePeople(bread, three, four).sharedBy).toEqual(four);
		expect(changePeople(beer, three, four).sharedBy).toEqual(["nico"]);
	});

	it("gives a product back to everyone when its only person leaves", () => {
		const product: Product = { ...beer, sharedBy: ["vale"] };
		expect(changePeople(product, three, ["cami", "nico"]).sharedBy).toEqual(["cami", "nico"]);
	});
});
