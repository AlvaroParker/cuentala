// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Balances } from "@/components/departures/balances";
import { Transfers } from "@/components/departures/transfers";
import type { AccountLine, AccountTransfer, DepartureAccounts } from "@/lib/types/departure";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(cleanup);

const names = {
	viewerId: "cami",
	subjectId: "vale",
	people: [
		{ id: "cami", name: "Cami" },
		{ id: "vale", name: "Vale (ya no está en la casa)" },
		{ id: "nico", name: "Nico" },
	],
};
function line(shareId: string, creditorId: string, amount: number, currency = "CLP"): AccountLine {
	return {
		shareId,
		expenseId: shareId,
		creditorId,
		debtorId: "vale",
		name: "Agua",
		currency,
		expenseDate: "2025-12-01",
		remainingMinor: amount,
		shareMinor: amount,
		totalMinor: amount,
		paidMinor: 0,
		settledMinor: 0,
		chargeId: null,
		expenseVersion: 1,
	};
}
it("shows a peso total only for multiple creditor rows, never grouping other currencies into it", () => {
	const accounts: DepartureAccounts = {
		participantId: "vale",
		people: [],
		agreements: [],
		transfers: [],
		charges: [],
		lines: [line("a", "cami", 3000), line("b", "cami", 2000), line("c", "nico", 7, "USD")],
	};
	const { rerender } = render(
		<Balances accounts={accounts} names={names} linksExpenses departureOn={null} />,
	);
	expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
	expect(screen.getByText("$5.000")).toBeVisible();
	expect(screen.getByText(/Vale te debe/)).toBeVisible();
	rerender(
		<Balances
			accounts={{ ...accounts, lines: [...accounts.lines, line("d", "nico", 1000)] }}
			names={names}
			linksExpenses
			departureOn={null}
		/>,
	);
	expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent("$6.000");
});

it("names the sender and recipient from each viewer's perspective, even with namesakes", () => {
	const transfer: AccountTransfer = {
		id: "t",
		debtorId: "vale",
		creditorId: "nico",
		currency: "CLP",
		amountMinor: 3000,
		recordedAt: "2025-12-10T12:00:00Z",
		paidOn: "2025-12-10",
		evidence: "recorded",
		canVoid: false,
		creditMinor: 0,
		heldMinor: 0,
		proofIds: [],
		retiredMinor: 0,
		settledMinor: 0,
		settlementId: null,
		unappliedMinor: 0,
		uses: [],
		voidedAt: null,
	};
	const { rerender } = render(<Transfers names={names} transfers={[transfer]} />);
	expect(screen.getByRole("heading", { name: "Vale le pagó a Nico" })).toBeVisible();
	rerender(<Transfers names={{ ...names, viewerId: "vale" }} transfers={[transfer]} />);
	expect(screen.getByRole("heading", { name: "Le pagaste a Nico" })).toBeVisible();
	rerender(
		<Transfers
			names={{ ...names, viewerId: "nico", people: [...names.people, { id: "new", name: "Vale" }] }}
			transfers={[transfer]}
		/>,
	);
	expect(screen.getByRole("heading", { name: "Vale (exintegrante) te pagó" })).toBeVisible();
});
