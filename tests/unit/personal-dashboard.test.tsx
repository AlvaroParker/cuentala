import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
	PersonalDebtOverview,
	UndatedPayments,
} from "@/components/dashboard/personal-debt-overview";
import { PersonalObligations } from "@/components/dashboard/personal-obligations";
import { PersonalSummaryCards } from "@/components/dashboard/personal-summary-cards";
import { debtLabels, simplification } from "@/components/dashboard/debt-labels";
import { calculateSettlementPlan } from "@/lib/settlement-plan";
import type { SettlementSimulation, SimulationDebt } from "@/lib/db/settlement-simulation";
import type { PersonalDashboardSummary } from "@/lib/types/dashboard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const summary: PersonalDashboardSummary = {
	amountDueToMeMinor: 3_000,
	amountOwedMinor: 2_000,
	dueToMeExpenseCount: 1,
	debtsByParticipant: [
		{
			amountDueToMeMinor: 3_000,
			amountDueToMeExpenseCount: 1,
			amountOwedMinor: 0,
			amountOwedExpenseCount: 0,
			participant: { id: "participant_trinidad", name: "Trinidad", slug: "trinidad", sortOrder: 3 },
		},
		{
			amountDueToMeMinor: 0,
			amountDueToMeExpenseCount: 0,
			amountOwedMinor: 2_000,
			amountOwedExpenseCount: 2,
			participant: { id: "participant_camila", name: "Camila", slug: "camila", sortOrder: 2 },
		},
	],
	expectedSpendMinor: 5_000,
	owedExpenseCount: 2,
	participantId: "participant_alvaro",
	recentExpenses: [],
	spentSoFarMinor: 6_000,
	view: "personal",
};

describe("personal dashboard", () => {
	it("shows both directions of the participant's active debts", () => {
		const markup = renderToStaticMarkup(<PersonalObligations summary={summary} />);

		expect(markup).toContain("Debes");
		expect(markup).toContain("$2.000");
		expect(markup).toContain("2 gastos pendientes");
		expect(markup).toContain("Te deben");
		expect(markup).toContain("$3.000");
		expect(markup).toContain("1 gasto por cobrar");
		expect(markup).toContain("/expenses?pending=mine");
		expect(markup).toContain("/expenses?payer=participant_alvaro&amp;pending=true");
	});

	it("uses this month’s purchases and actual reimbursements for Tu mes", () => {
		const markup = renderToStaticMarkup(
			<PersonalSummaryCards
				spending={{
					paidUpfrontAmountMinor: 8100,
					allocatedAmountMinor: 4500,
					reimbursedAmountMinor: 1200,
					receivedReimbursementsAmountMinor: 2000,
				}}
			/>,
		);
		expect(markup).toContain("$7.300");
		expect(markup).toContain("$4.500");
		expect(markup).toContain("/statements");
	});

	it("explains current cash spent and the participant's final share", () => {
		const markup = renderToStaticMarkup(<PersonalObligations summary={summary} />);

		expect(markup).toContain("Gastado hasta hoy");
		expect(markup).toContain("$6.000");
		expect(markup).toContain("Tu gasto total");
		expect(markup).toContain("$5.000");
	});

	it("keeps the two directions separate, with debtors and creditors in the supplied order", () => {
		const markup = renderToStaticMarkup(
			<PersonalDebtOverview
				viewerId={summary.participantId}
				debts={[
					...summary.debtsByParticipant,
					{
						amountDueToMeMinor: 1_000,
						amountDueToMeExpenseCount: 1,
						amountOwedMinor: 500,
						amountOwedExpenseCount: 1,
						participant: { id: "participant_dual", name: "Dual", slug: "dual", sortOrder: 4 },
					},
				]}
			/>,
		);

		expect(markup.indexOf("Camila")).toBeLessThan(markup.indexOf("Dual"));
		expect(markup.indexOf("Trinidad")).toBeLessThan(markup.lastIndexOf("Dual"));
		expect(markup).toContain("Le debes a Camila");
		expect(markup).toContain("$2.000");
		expect(markup).toContain("2 gastos");
		expect(markup).toContain("Registrar pago a Camila");
		expect(markup).toContain("$3.000");
		expect(markup).toContain("$500");
		expect(markup).toContain("$1.000");
	});

	it("offers transfers only for pairs whose pending balances are all in pesos", () => {
		const [trinidad, camila] = summary.debtsByParticipant;
		const debts = [
			{ ...trinidad, amountOwedMinor: 500, amountOwedExpenseCount: 1 },
			{ ...camila, unsupportedCurrency: true },
		];
		const markup = renderToStaticMarkup(
			<PersonalDebtOverview viewerId={summary.participantId} debts={debts} />,
		);
		expect(markup).toContain("/transfers/new?to=participant_trinidad");
		expect(markup).not.toContain("/transfers/new?to=participant_camila");
		const undated = renderToStaticMarkup(<UndatedPayments debts={debts} />);
		expect(undated).not.toContain("Registrar pago total a Camila");
		expect(undated).toContain("Registrar pago total a Trinidad");
		expect(markup).toContain("$2.000");
		expect(markup).toContain("Hay deudas en otra moneda");
	});

	it("shows an all-clear state when no participant relationships are active", () => {
		const markup = renderToStaticMarkup(
			<PersonalDebtOverview viewerId={summary.participantId} debts={[]} />,
		);

		expect(markup).toContain("Estás al día.");
	});

	it("renders a clear state without hiding zero amounts", () => {
		const markup = renderToStaticMarkup(
			<PersonalObligations
				summary={{
					...summary,
					amountDueToMeMinor: 0,
					amountOwedMinor: 0,
					dueToMeExpenseCount: 0,
					owedExpenseCount: 0,
				}}
			/>,
		);

		expect(markup).toContain("No debes nada");
		expect(markup).toContain("Te deben");
		expect(markup).toContain("No tienes reembolsos por cobrar");
		expect(markup).toContain("$0");
	});
});

describe("dashboard settlement hint", () => {
	const [trinidad, camila] = summary.debtsByParticipant;
	const viewer = summary.participantId;
	const debt = (
		debtorId: string,
		creditorId: string,
		remainingMinor: number,
		name: string,
	): SimulationDebt => ({
		householdId: "house",
		expenseDate: "2026-12-12",
		expenseVersion: 1,
		currency: "CLP",
		shareId: name,
		expenseId: name,
		expenseName: name,
		debtorId,
		creditorId,
		remainingMinor,
	});
	const debts = [
		debt(trinidad.participant.id, viewer, 800, "Agua"),
		debt(viewer, camila.participant.id, 2000, "Luz"),
	];
	const simulation: SettlementSimulation = {
		names: new Map([[trinidad.participant.id, "Trinidad"]]),
		debts,
		agreements: [],
		credits: [],
		memberSince: new Map(),
		problems: [],
		plan: calculateSettlementPlan(debts),
	};
	it("only suggests the reduction routed through the viewer by the current simulation", () => {
		expect(simplification(simulation, viewer, camila)).toEqual({
			from: "Trinidad",
			remainingMinor: 1200,
		});
		expect(simplification({ ...simulation, plan: null }, viewer, camila)).toBeUndefined();
		expect(
			simplification(simulation, viewer, { ...camila, unsupportedCurrency: true }),
		).toBeUndefined();
		expect(
			simplification(simulation, viewer, { ...camila, amountOwedMinor: 9000 }),
		).toBeUndefined();
		const direct = debts.slice(1);
		expect(
			simplification(
				{ ...simulation, debts: direct, plan: calculateSettlementPlan(direct) },
				viewer,
				camila,
			),
		).toBeUndefined();
	});
	it("keeps incoming and outgoing labels separate and falls back to a count on stale data", () => {
		const labels = debtLabels(simulation, viewer, [
			{ ...trinidad, amountDueToMeMinor: 800 },
			camila,
		]);
		expect(labels[trinidad.participant.id].due).toBe("Agua");
		expect(labels[trinidad.participant.id].owed).toBeUndefined();
		expect(labels[camila.participant.id].owed).toBeUndefined();
	});
	it("links the agreement already covering the share instead of suggesting another payment", () => {
		const plan = structuredClone(simulation.plan!);
		const path = plan.transfers.flatMap((t) => t.paths).find((p) => p.shareIds.length === 2)!;
		path.agreementId = "in-progress";
		expect(simplification({ ...simulation, plan }, viewer, camila)).toEqual({
			agreementId: "in-progress",
		});
	});
});
