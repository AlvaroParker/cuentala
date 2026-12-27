import { describe, expect, it } from "vitest";
import { getActiveNavigationHref } from "@/components/layout/active-navigation-link";

const navigationHrefs = ["/", "/expenses", "/household", "/settings", "/settings/users"];

describe("getActiveNavigationHref", () => {
	it("highlights Resumen on the home page and on payments", () => {
		expect(getActiveNavigationHref("/", navigationHrefs)).toBe("/");
		expect(getActiveNavigationHref("/transfers/new", navigationHrefs)).toBe("/");
		expect(getActiveNavigationHref("/statements", navigationHrefs)).toBe("/");
		expect(getActiveNavigationHref("/expenses", navigationHrefs)).not.toBe("/");
	});

	it("keeps a section highlighted on nested routes", () => {
		expect(getActiveNavigationHref("/expenses/expense-1/edit", navigationHrefs)).toBe("/expenses");
		expect(getActiveNavigationHref("/household", navigationHrefs)).toBe("/household");
	});

	it("keeps Ajustes active for household management, departures and former accounts", () => {
		for (const path of ["/households", "/departures", "/departures/abc", "/former/abc"]) {
			expect(getActiveNavigationHref(path, navigationHrefs)).toBe("/settings");
		}
		expect(getActiveNavigationHref("/households", [...navigationHrefs, "/households"])).toBe(
			"/households",
		);
	});
	it("prefers the most specific navigation entry", () => {
		expect(getActiveNavigationHref("/settings/users", navigationHrefs)).toBe("/settings/users");
	});

	it("keeps Casa active while viewing agreements unless they have a separate entry", () => {
		expect(getActiveNavigationHref("/settlements", navigationHrefs)).toBe("/household");
		expect(getActiveNavigationHref("/settlements/id", navigationHrefs)).toBe("/household");
		expect(getActiveNavigationHref("/settlements", [...navigationHrefs, "/settlements"])).toBe(
			"/settlements",
		);
	});
});
