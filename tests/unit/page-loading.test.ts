import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadingShell } from "@/components/layout/page-loading";

describe("protected page loading", () => {
	it("matches Page's back and task modes for every route with a selected household", () => {
		const routes = readdirSync("src/app/(protected)", { encoding: "utf8", recursive: true })
			.filter((file) => file.endsWith("page.tsx"))
			.map((file) => "/" + file.replace(/\/?page\.tsx$/, ""))
			.sort();
		expect(Object.groupBy(routes, (route) => loadingShell(route, [], true))).toEqual({
			main: ["/", "/expenses", "/household", "/settings"],
			task: ["/expenses/[id]/edit", "/expenses/drafts/[id]/edit", "/expenses/new"],
			back: [
				"/departures",
				"/departures/[id]",
				"/expenses/[id]",
				"/expenses/[id]/history",
				"/expenses/deleted",
				"/expenses/drafts",
				"/expenses/drafts/[id]",
				"/expenses/products",
				"/former/[participantId]",
				"/household/bills",
				"/household/budgets",
				"/household/information",
				"/households",
				"/settings/account",
				"/settings/categories",
				"/settings/data",
				"/settings/notifications",
				"/settings/split-presets",
				"/settings/users",
				"/settlements",
				"/settlements/[id]",
				"/statements",
				"/transfers",
				"/transfers/[id]",
				"/transfers/[id]/apply", // Redirects to payment detail.
				"/transfers/new",
			],
		});
	});

	it("only hides the tabs for a payment with a single nonempty recipient", () => {
		expect(loadingShell("/transfers/new", ["p1"], true)).toBe("task");
		expect(loadingShell("/transfers/new", [""], true)).toBe("back");
		expect(loadingShell("/transfers/new", ["p1", "p2"], true)).toBe("back");
	});

	it("keeps the account header on the chooser until a household is selected", () => {
		expect(loadingShell("/households", [], false)).toBe("main");
	});
});
