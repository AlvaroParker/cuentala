import { describe, expect, it } from "vitest";
import { formatVersion, readPublication } from "@/lib/publication";

const complete = {
	address: "Calle Falsa 123, Santiago",
	email: "ayuda@example.com",
	name: "Persona de Ejemplo",
	version: "2026-11-01",
};

describe("publication", () => {
	it("is a draft while nothing is set, and published once everything is", () => {
		expect(readPublication({ address: "", email: undefined, name: " " })).toBeNull();
		expect(readPublication({ ...complete, name: " Persona de Ejemplo " })).toEqual(complete);
		expect(formatVersion(complete.version)).toBe("1 de noviembre de 2026");
	});

	it.each([
		[{ ...complete, address: "" }, "NEXT_PUBLIC_PUBLISHER_ADDRESS"],
		[{ ...complete, email: "ayuda" }, "NEXT_PUBLIC_SUPPORT_EMAIL"],
		[{ ...complete, version: "2026-02-30" }, "NEXT_PUBLIC_LEGAL_VERSION"],
		[{ ...complete, version: "01-11-2026" }, "NEXT_PUBLIC_LEGAL_VERSION"],
	])("stops the build instead of publishing incomplete pages (%#)", (values, variable) => {
		expect(() => readPublication(values)).toThrow(variable);
	});
});
