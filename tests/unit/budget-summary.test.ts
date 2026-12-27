import { describe, expect, it } from "vitest";
import { budgetSummary } from "@/components/household/budget-summary";

describe("household budget summary", () => {
	const water = { limitMinor: 1_000, projectedMinor: 0 };
	const other = { limitMinor: null, projectedMinor: 7_001 };
	const report = {
		categories: [water, other],
		totals: { incomplete: false, projectedMinor: 7_001 },
		otherCurrencyCount: 0,
	};

	it("compares the same categories and discloses spending outside them", () => {
		expect(budgetSummary(report)).toBe("$0 de $1.000 en categorías con límite");
		// An uncategorized bill appears only in the report total.
		expect(budgetSummary({ ...report, categories: [water] })).toBe(
			"$0 de $1.000 en categorías con límite",
		);
	});

	it("counts a zero limit and omits the qualifier when all spending is covered", () => {
		const categories = [
			{ ...other, limitMinor: 0 },
			{ ...water, limitMinor: null },
		];
		expect(budgetSummary({ ...report, categories })).toBe("$7.001 de $0");
	});

	it("adds multiple limits without losing a peso beyond the safe integer range", () => {
		const categories = [water, { ...other, limitMinor: Number.MAX_SAFE_INTEGER }];
		expect(budgetSummary({ ...report, categories })).toBe("$7.001 de $9.007.199.254.741.991");
	});

	it("shows the full projection with no limits, incomplete data or other currencies", () => {
		expect(budgetSummary({ ...report, categories: [other] })).toBe("$7.001");
		expect(budgetSummary({ ...report, totals: { ...report.totals, incomplete: true } })).toBe(
			"Cierre parcial de $7.001",
		);
		expect(budgetSummary({ ...report, otherCurrencyCount: 1 })).toBe("Cierre parcial de $7.001");
	});
});
