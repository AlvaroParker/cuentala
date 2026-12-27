import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createExpense, listExpenses, softDeleteExpense } from "@/lib/db/expenses";
import { updateShareStatus } from "@/lib/db/expense-shares";
import { TEST_HOUSEHOLD_ID } from "../fixtures/constants";
import { insertTestHousehold, insertTestUser } from "../fixtures/households";
import { createTestBindings, type TestBindings } from "../fixtures/miniflare";

const NOW = new Date("2026-07-09T21:00:00.000Z");

describe("expense search and filters", () => {
	let bindings: TestBindings;
	beforeEach(async () => {
		bindings = await createTestBindings();
		await insertTestUser(bindings.database, {
			displayName: "Alvaro",
			id: "user_alvaro",
			participantId: "participant_alvaro",
			username: "alvaro",
		});
		await insertTestUser(bindings.database, {
			displayName: "Trinidad",
			id: "user_trinidad",
			participantId: "participant_trinidad",
			username: "trinidad",
		});
	});
	afterEach(async () => bindings.dispose());

	it("counts the full filtered lists for each chip in the viewer's household", async () => {
		const { database } = bindings;
		const viewer = "participant_alvaro";
		const camila = "participant_camila";
		const trinidad = "participant_trinidad";
		const context = { database, householdId: TEST_HOUSEHOLD_ID, currentParticipantId: viewer };
		const purchase = {
			currency: "CLP" as const,
			name: "Feria",
			description: "Compra semanal",
			amountMinor: 3000,
			kindId: "kind-groceries",
			expenseDate: "2026-07-09",
			paidByParticipantId: viewer,
			participantIds: [viewer, camila, trinidad],
		};
		for (const changes of [
			{},
			{ paidByParticipantId: camila },
			{ paidByParticipantId: trinidad },
			{ participantIds: [viewer] },
			{ description: "Otra cosa" },
			{ expenseDate: "2026-07-10" },
			{ kindId: "kind-other" },
		]) {
			(
				await createExpense(
					TEST_HOUSEHOLD_ID,
					{ ...purchase, ...changes },
					"user_alvaro",
					database,
					NOW,
				)
			).unwrap();
		}
		const removed = (
			await createExpense(TEST_HOUSEHOLD_ID, purchase, "user_alvaro", database, NOW)
		).unwrap();
		(await softDeleteExpense(TEST_HOUSEHOLD_ID, removed.id, "user_alvaro", database, NOW)).unwrap();
		await insertTestHousehold(database, "other", "Otra casa", "other-");
		await insertTestUser(database, {
			id: "other_user",
			participantId: "other_member",
			householdId: "other",
		});
		(
			await createExpense(
				"other",
				{
					...purchase,
					kindId: "other-kind-groceries",
					paidByParticipantId: "other_member",
					participantIds: ["other_member"],
				},
				"other_user",
				database,
				NOW,
			)
		).unwrap();

		const filters = {
			q: " semanal ",
			dateFrom: "2026-07-09",
			dateTo: "2026-07-09",
			kind: "kind-groceries",
			pageSize: 1,
		};
		const all = (await listExpenses(filters, context)).unwrap();
		const mine = (await listExpenses({ ...filters, pending: "mine" }, context)).unwrap();
		const owed = (
			await listExpenses({ ...filters, payer: viewer, pending: true }, context)
		).unwrap();
		const expected = { all: all.total, mine: mine.total, owed: owed.total };
		expect(expected).toEqual({ all: 4, mine: 2, owed: 1 });
		expect(all).not.toHaveProperty("counts");
		const web = { ...context, includeChipCounts: true } as const;
		expect((await listExpenses({}, web)).unwrap().counts.all).toBe(7);
		for (const state of [
			{},
			{ pending: "mine" },
			{ pending: true, payer: viewer },
			{ pending: true },
			{ pending: false },
		] as const) {
			const page = (await listExpenses({ ...filters, ...state }, web)).unwrap();
			expect(page.counts).toEqual(expected);
			expect(page.total).toBe(
				(await listExpenses({ ...filters, ...state }, context)).unwrap().total,
			);
		}
		const byPayer = (
			await listExpenses({ ...filters, payer: camila, pending: "mine" }, web)
		).unwrap();
		expect(byPayer.counts).toEqual({ all: 1, mine: 1, owed: 0 });
	});

	it("combines search, payer, pending, stable sorting, pagination, and deletion exclusion", async () => {
		const fixtures = [
			{
				date: "2026-07-08",
				description: "feria del barrio",
				kind: "kind-other",
				name: "Verduras",
				payer: "participant_camila",
			},
			{
				date: "2026-07-09",
				description: "compra semanal",
				kind: "kind-groceries",
				name: "Mercado",
				payer: "participant_camila",
			},
			{
				date: "2026-07-09",
				description: "para la once",
				kind: "kind-other",
				name: "Pan",
				payer: "participant_alvaro",
			},
		];
		const created = [];
		for (const [index, item] of fixtures.entries()) {
			const result = await createExpense(
				TEST_HOUSEHOLD_ID,
				{
					amountMinor: 3000,
					currency: "CLP",
					kindId: item.kind,
					expenseDate: item.date,
					name: item.name,
					description: item.description,
					paidByParticipantId: item.payer,
					participantIds: ["participant_alvaro", "participant_camila", "participant_trinidad"],
				},
				"user_alvaro",
				bindings.database,
				new Date(NOW.getTime() + index * 1000),
			);
			if (result.err) throw new Error("fixture failed");
			created.push(result.val);
		}
		// Each share owner marks their own share; admins cannot mark other people's shares.
		for (const share of created[0].shares.filter((item) => item.status === "pending")) {
			const paid = await updateShareStatus(
				TEST_HOUSEHOLD_ID,
				share.id,
				"paid",
				{
					id: share.participant.id.replace("participant_", "user_"),
					participantId: share.participant.id,
				},
				bindings.database,
				NOW,
			);
			expect(paid.ok && paid.val.kind).toBe("updated");
		}

		const combined = await listExpenses(
			{ kind: "kind-groceries", payer: "participant_camila", pending: true, q: " compra " },
			{ database: bindings.database, householdId: TEST_HOUSEHOLD_ID },
		);
		expect(combined.ok && combined.val.expenses.map((expense) => expense.name)).toEqual([
			"Mercado",
		]);
		const settled = await listExpenses(
			{ pending: false },
			{ database: bindings.database, householdId: TEST_HOUSEHOLD_ID },
		);
		expect(settled.ok && settled.val.expenses.map((expense) => expense.name)).toEqual(["Verduras"]);
		const personal = await listExpenses(
			{ payer: "participant_camila", pending: "mine", q: "mercado" },
			{
				currentParticipantId: "participant_alvaro",
				database: bindings.database,
				householdId: TEST_HOUSEHOLD_ID,
			},
		);
		expect(personal.ok && personal.val.expenses.map((expense) => expense.name)).toEqual([
			"Mercado",
		]);
		const missingIdentity = await listExpenses(
			{ pending: "mine" },
			{ database: bindings.database, householdId: TEST_HOUSEHOLD_ID },
		);
		expect(missingIdentity.err).toBe(true);
		const firstPage = await listExpenses(
			{ page: 1, pageSize: 2 },
			{ database: bindings.database, householdId: TEST_HOUSEHOLD_ID },
		);
		const secondPage = await listExpenses(
			{ page: 2, pageSize: 2 },
			{ database: bindings.database, householdId: TEST_HOUSEHOLD_ID },
		);
		expect(firstPage.ok && firstPage.val.expenses.map((expense) => expense.name)).toEqual([
			"Pan",
			"Mercado",
		]);
		expect(secondPage.ok && secondPage.val.expenses.map((expense) => expense.name)).toEqual([
			"Verduras",
		]);
		const alvaroMarketShare = created[1].shares.find(
			(share) => share.participant.id === "participant_alvaro",
		);
		if (!alvaroMarketShare) throw new Error("Alvaro share fixture is missing");
		await updateShareStatus(
			TEST_HOUSEHOLD_ID,
			alvaroMarketShare.id,
			"paid",
			{ id: "user_alvaro", participantId: "participant_alvaro" },
			bindings.database,
			NOW,
		);
		const personalAfterPayment = await listExpenses(
			{ pending: "mine" },
			{
				currentParticipantId: "participant_alvaro",
				database: bindings.database,
				householdId: TEST_HOUSEHOLD_ID,
			},
		);
		expect(personalAfterPayment.ok && personalAfterPayment.val.expenses).toEqual([]);

		await softDeleteExpense(
			TEST_HOUSEHOLD_ID,
			created[2].id,
			"user_alvaro",
			bindings.database,
			NOW,
		);
		const active = await listExpenses(
			{},
			{ database: bindings.database, householdId: TEST_HOUSEHOLD_ID },
		);
		expect(active.ok && active.val.expenses.map((expense) => expense.name)).toEqual([
			"Mercado",
			"Verduras",
		]);
	});
});
