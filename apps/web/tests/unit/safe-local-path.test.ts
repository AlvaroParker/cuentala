import { describe, expect, it } from "vitest";
import { householdDestination, safeLocalPath, withCallback } from "@/lib/util/request";

describe("safeLocalPath", () => {
	it("keeps same-site paths", () => {
		expect(safeLocalPath("/expenses/abc?tab=1#top")).toBe("/expenses/abc?tab=1#top");
	});

	it.each([
		"//evil.example",
		"/\\evil.example",
		"/\t/evil.example",
		"/.//evil.example",
		"https://evil.example",
		"x",
	])("sends %j home instead of off-site", (value) => {
		expect(safeLocalPath(value)).toBe("/");
	});
});

describe("household destination", () => {
	it("preserves a local path, its query and a fragment from a household link", () => {
		const path = "/household/bills?month=2026-12&name=gas%20natural#avisos";
		expect(householdDestination(path)).toBe(path);
	});

	it.each([
		"/households",
		"/expenses/../households/?next=/expenses",
		"/households#here",
		"/households/open?next=/households",
		"/expenses/%zz",
		"//evil.example",
	])("falls back to home for %j", (value) => {
		expect(householdDestination(value)).toBe("/");
	});
});

describe("withCallback", () => {
	it("keeps a whole consent request across the sign-in pages", () => {
		const request = "/oauth/authorize?client_id=a&scope=expenses%3Aread+offline_access&state=x%26y";
		const next = new URL(withCallback("/register", request), "https://app.example");
		expect(next.pathname).toBe("/register");
		expect(safeLocalPath(next.searchParams.get("callbackUrl"))).toBe(request);
		expect(withCallback("/register", "/")).toBe("/register");
	});
});
