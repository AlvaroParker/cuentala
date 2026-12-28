import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import { DELETE as deleteAccount } from "@/app/api/profile/route";
import { auth } from "@/auth";
import { DELETED_ACCOUNT_NAME } from "@/lib/const/account-deletion";
import { deleteOwnAccount, listDeletionEffects } from "@/lib/db/account-deletion";
import { getDepartureDetails, issueFinalStatement } from "@/lib/db/departure-accounts";
import { answerCharge, proposeCharge } from "@/lib/db/departure-charges";
import { findCurrentDeparture, setDepartureDay } from "@/lib/db/departures";
import { attachSharePaymentProof } from "@/lib/db/expense-shares";
import { createExpense, findExpenseById, softDeleteExpense } from "@/lib/db/expenses";
import { createHousehold, endHouseholdMembership } from "@/lib/db/households";
import { attachExpenseReceipt } from "@/lib/db/receipts";
import {
	type NotificationRecipient,
	startNotificationDelivery,
} from "@/lib/db/notification-deliveries";
import { recordReimbursement } from "@/lib/db/reimbursements";
import { deletePendingFiles } from "@/lib/services/file-deletions";
import type { MemberActor } from "@/lib/types/actor";
import { hashPassword } from "@/lib/util/password";
import { TEST_HOUSEHOLD_ID as HOME } from "../fixtures/constants";
import { insertTestHousehold, insertTestUser, prepareTestMembership } from "../fixtures/households";
import { createTestBindings, type TestBindings } from "../fixtures/miniflare";
import { applyTestOffset } from "../fixtures/offset";
import { applyTestRedirect, approveTestRedirect } from "../fixtures/redirects";

const state = vi.hoisted(() => ({
	background: [] as Promise<unknown>[],
	database: undefined as D1Database | undefined,
	receipts: undefined as R2Bucket | undefined,
}));
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("next/server", async (original) => ({
	...(await original<typeof import("next/server")>()),
	after: (task: () => Promise<unknown>) => state.background.push(task()),
}));
vi.mock("@/lib/db/bindings", () => ({
	getBindings: () => ({ DB: state.database, RECEIPTS: state.receipts }),
	getDatabase: () => state.database,
}));

const CABIN = "household_cabin";
const PASSWORD = "clave-de-prueba-larga";
const AT = "2026-06-20T12:00:00.000Z";
const LATER = "2099-01-01T00:00:00.000Z";
const member = (name: string, householdId = HOME): MemberActor => ({
	householdId,
	participantId: `participant_${name}`,
	userId: `user_${name}`,
});
const ANA = member("ana");
const BETO = member("beto");
const SOL = member("sol");
const CARLA = member("carla", CABIN);
const DORA = member("dora", CABIN);

/** Tables that hold no records of a household. Any other one must be filled by the test below. */
const NOT_HOUSEHOLD_TABLES = [
	"account_email_tokens",
	"account_rate_limits",
	"account_sessions",
	"app_users",
	"expense_history_actor",
	"file_deletions",
	"household_erasures",
	"household_migration_accounts",
	"login_attempts",
	"oauth_clients",
	"oauth_rate_limits",
	"participant_bank_accounts",
];

type Row = Record<string, unknown>;

describe("account deletion", () => {
	let bindings: TestBindings;
	let database: D1Database;

	beforeEach(async () => {
		bindings = await createTestBindings();
		database = bindings.database;
		state.database = database;
		state.receipts = bindings.receipts;
		state.background = [];
		await insertTestHousehold(database, CABIN, "Cabaña", "cabin-");
		for (const [actor, displayName, role] of [
			[ANA, "Ana Soto", "admin"],
			[BETO, "Beto Rojas", "member"],
			[SOL, "Sol Vega", "member"],
			[CARLA, "Carla Paz", "admin"],
			[DORA, "Dora Luz", "member"],
		] as const)
			await insertTestUser(database, {
				displayName,
				email: `${actor.userId.slice(5)}@example.com`,
				householdId: actor.householdId,
				id: actor.userId,
				participantId: actor.participantId,
				role,
				username: actor.userId.slice(5),
			});
		await database
			.prepare("UPDATE app_users SET password_hash = ?")
			.bind(await hashPassword(PASSWORD))
			.run();
	});

	afterEach(() => bindings.dispose());

	const insert = (table: string, row: Row) =>
		database
			.prepare(
				`INSERT INTO ${table} (${Object.keys(row).join(",")})
				 VALUES (${Object.keys(row)
						.map(() => "?")
						.join(",")})`,
			)
			.bind(...Object.values(row))
			.run();

	/** The households that the screen says will be erased. */
	const reviewErasures = async (actor: MemberActor) =>
		(await listDeletionEffects(actor.userId, database))
			.unwrap()
			.flatMap(({ erased, id }) => (erased ? [id] : []));

	const erase = async (actor: MemberActor, password = PASSWORD, reviewed?: string[]) =>
		(
			await deleteOwnAccount(
				actor.userId,
				password,
				reviewed ?? (await reviewErasures(actor)),
				database,
			)
		).unwrap();

	const store = async (objectKey: string) => {
		await bindings.receipts.put(objectKey, "archivo");
		return { contentType: "image/png", filename: "foto.png", objectKey, sizeBytes: 7 } as const;
	};

	const storedFiles = async () =>
		(await bindings.receipts.list()).objects.map(({ key }) => key).sort();

	async function buy(
		payer: MemberActor,
		people: MemberActor[],
		amountMinor: number,
		name: string,
		kindId = "kind-other",
	) {
		const created = await createExpense(
			payer.householdId,
			{
				amountMinor,
				currency: "CLP",
				expenseDate: "2026-06-05",
				kindId,
				name,
				paidByParticipantId: payer.participantId,
				participantIds: people.map(({ participantId }) => participantId),
			},
			payer.userId,
		);
		return created.unwrap();
	}

	async function pay(
		debtor: MemberActor,
		creditor: MemberActor,
		expenseId: string,
		amount: number,
	) {
		const payment = await recordReimbursement(
			{
				amountMinor: amount,
				expenseIds: [expenseId],
				idempotencyKey: `pay-${expenseId}`,
				paidToParticipantId: creditor.participantId,
			},
			debtor,
			`hash-${expenseId}`,
			await store(`payment-proofs/${expenseId}`),
			database,
		);
		if (payment.kind !== "recorded") throw new Error(payment.kind);
	}

	async function connectAssistant(actor: MemberActor) {
		const id = `${actor.userId}-${actor.householdId}`;
		await database
			.prepare(
				`INSERT OR IGNORE INTO oauth_clients (id, name, redirect_uris_json, grant_types_json,
				 response_types_json, token_endpoint_auth_method, created_at, updated_at)
				 VALUES ('client', 'Asistente', '[]', '[]', '[]', 'none', ?1, ?1)`,
			)
			.bind(AT)
			.run();
		const owner = { client_id: "client", user_id: actor.userId, resource: "r", scopes: "s" };
		const grant = `grant-${id}`;
		await insert("oauth_grants", {
			...owner,
			created_at: AT,
			household_id: actor.householdId,
			id: grant,
			updated_at: AT,
		});
		const issued = { ...owner, created_at: AT, expires_at: LATER, grant_id: grant };
		await insert("oauth_authorization_codes", {
			...issued,
			code_challenge: "c".repeat(43),
			code_challenge_method: "S256",
			code_hash: `code-${id}`,
			id: `code-${id}`,
			redirect_uri: "https://example.test",
		});
		await insert("oauth_access_tokens", {
			...issued,
			id: `access-${id}`,
			token_hash: `access-${id}`,
		});
		const refresh = (generation: number, replacedBy: string | null) =>
			insert("oauth_refresh_tokens", {
				...issued,
				family_id: `family-${id}`,
				generation,
				id: `refresh-${generation}-${id}`,
				replaced_by_token_id: replacedBy,
				rotated_at: replacedBy && AT,
				token_hash: `refresh-${generation}-${id}`,
			});
		await refresh(1, null);
		await refresh(0, `refresh-1-${id}`);
		return grant;
	}

	/** Leaves at least one record of the household in every table that can hold one. */
	async function fillHome() {
		const receipt = await buy(ANA, [ANA, BETO, SOL], 9000, "Feria");
		(await attachExpenseReceipt(ANA, receipt.id, await store("receipts/feria"), database)).unwrap();
		await pay(BETO, ANA, receipt.id, 1000);
		const proven = await buy(ANA, [ANA, SOL], 4000, "Pan");
		const share = proven.shares.find(({ participant }) => participant.id === SOL.participantId)!;
		for (const file of ["primero", "segundo"])
			await attachSharePaymentProof(
				HOME,
				share.id,
				await store(`payment-proofs/${file}`),
				{ id: SOL.userId, participantId: SOL.participantId },
				database,
			);

		const cancelled = await buy(ANA, [ANA, BETO], 2000, "Anulada");
		await pay(BETO, ANA, cancelled.id, 1000);
		const { version } = (await findExpenseById(HOME, cancelled.id, database)).unwrap()!;
		(
			await softDeleteExpense(
				HOME,
				cancelled.id,
				ANA.userId,
				database,
				new Date(),
				version,
				"credit",
			)
		).unwrap();

		const debt = async (payer: MemberActor, debtor: MemberActor, name: string) =>
			(await buy(payer, [debtor], 5000, name)).shares[0].id;
		await applyTestOffset(
			database,
			[await debt(ANA, BETO, "Luz"), await debt(BETO, ANA, "Agua")],
			2000,
			AT,
		);
		await applyTestRedirect(
			database,
			[await debt(BETO, SOL, "Gas"), await debt(ANA, BETO, "Internet")],
			3000,
			AT,
			"2026-06-20",
		);

		await setDepartureDay(
			SOL,
			{ departureOn: "2026-06-12", participantId: SOL.participantId, version: null },
			database,
		);
		const departure = (await findCurrentDeparture(HOME, SOL.participantId, database)).unwrap()!;
		const proposed = (
			await proposeCharge(ANA, departure.id, {
				amountMinor: 1000,
				creditorId: ANA.participantId,
				debtorId: SOL.participantId,
				kind: "adjustment",
				label: "Limpieza",
				requestKey: "limpieza",
			})
		).unwrap();
		if (proposed.kind !== "done") throw new Error(proposed.kind);
		(await answerCharge(SOL, proposed.chargeId, "agree")).unwrap();
		const review = (await getDepartureDetails(SOL, departure)).unwrap()?.review;
		if (review?.kind !== "review") throw new Error("Expected a statement to review.");
		(await issueFinalStatement(SOL, departure, review.reviewToken)).unwrap();

		await insert("household_information_items", {
			created_at: AT,
			created_by_user_id: BETO.userId,
			household_id: HOME,
			icon_key: "water",
			id: "provider",
			retired_sort_key: 1,
			sort_order: 1,
			title: "Agua",
			updated_at: AT,
			updated_by_user_id: BETO.userId,
		});
		await insert("household_information_fields", {
			display_type: "text",
			id: "field",
			item_id: "provider",
			label: "Cliente",
			sort_order: 1,
			value: "123",
		});
		await insert("expense_expectations", {
			enabled: 1,
			household_id: HOME,
			id: "rule",
			interval_months: 1,
			kind_id: "kind-other",
			label: "Agua",
			payer_id: BETO.participantId,
			provider_id: "provider",
			responsible_id: SOL.participantId,
			rule_key: "agua",
			start_month: "2026-01",
			updated_at: AT,
			updated_by_user_id: BETO.userId,
		});
		await insertDraft(ANA, "draft-shared", "household");
		await insert("household_bills", {
			actual_minor: 1000,
			draft_id: "draft-shared",
			household_id: HOME,
			invoice_key: (await store("bill-invoices/agua")).objectKey,
			invoice_name: "agua.png",
			invoice_size: 7,
			invoice_type: "image/png",
			period: "2026-06",
			revision: "r1",
			rule_key: "agua",
			snapshot: "{}",
			updated_at: AT,
			updated_by: BETO.userId,
		});
		await insert("bill_observations", {
			amount_minor: 1000,
			bill_revision: "r1",
			client_id: "client",
			grant_id: await connectAssistant(BETO),
			household_id: HOME,
			id: "observation",
			period: "2026-06",
			provider: "Agua",
			received_at: AT,
			reviewed_at: AT,
			reviewed_by: ANA.userId,
			rule_key: "agua",
			source_hash: "hash",
			source_version: 1,
			submitted_by: BETO.userId,
		});
		for (const [actor, kind] of [
			[ANA, "ana"],
			[BETO, "beto"],
		] as const) {
			await insert("notification_preferences", {
				enabled: 1,
				follows_household: 1,
				household_id: HOME,
				revision: "r",
				settings: "{}",
				updated_at: AT,
				user_id: actor.userId,
			});
			await insert("notification_deliveries", {
				created_at: AT,
				household_id: HOME,
				id: `delivery-${kind}`,
				local_date: "2026-06-20",
				next_attempt_at: AT,
				user_id: actor.userId,
			});
			await insert("notification_items", {
				delivery_id: `delivery-${kind}`,
				household_id: HOME,
				item_key: "item",
				user_id: actor.userId,
			});
			await insert("monthly_budgets", {
				amount_minor: 1000,
				household_id: HOME,
				kind_id: "kind-other",
				owner_id: actor.participantId,
				period: "2026-06",
				revision: `budget-${kind}`,
				updated_at: AT,
				updated_by: actor.userId,
			});
			await insert("mcp_idempotency_records", {
				created_at: AT,
				expense_id: receipt.id,
				expires_at: LATER,
				household_id: HOME,
				id: `key-${kind}`,
				idempotency_key: "key",
				request_hash: "hash",
				tool_name: "create_expense",
				user_id: actor.userId,
			});
		}
		await insert("notification_defaults", {
			household_id: HOME,
			revision: "r",
			settings: "{}",
			updated_at: AT,
		});
		await insert("split_presets", {
			definition: "{}",
			household_id: HOME,
			id: "preset",
			name_key: "preset",
		});
		await insert("household_invitations", {
			created_at: AT,
			created_by_user_id: ANA.userId,
			expires_at: LATER,
			household_id: HOME,
			id: "invitation",
			token_hash: "invitation",
		});
		await insert("household_creation_invitations", {
			created_at: AT,
			created_household_id: HOME,
			expires_at: LATER,
			id: "creation",
			token_hash: "h".repeat(43),
			used_at: AT,
		});
		await database
			.prepare("UPDATE app_users SET retired_participant_id = ? WHERE id = ?")
			.bind(ANA.participantId, DORA.userId)
			.run();
		return { receipt, share };
	}

	async function insertDraft(actor: MemberActor, id: string, visibility: "household" | "private") {
		await insert("expense_drafts", {
			content: JSON.stringify({ name: `Secreto de ${actor.userId}` }),
			created_at: AT,
			created_by_user_id: actor.userId,
			household_id: actor.householdId,
			id,
			receipt_content_type: "image/png",
			receipt_filename: "borrador.png",
			receipt_object_key: (await store(`receipts/${id}`)).objectKey,
			receipt_size_bytes: 7,
			updated_at: AT,
			updated_by_user_id: actor.userId,
			visibility,
		});
	}

	async function dump() {
		const tables = await database
			.prepare(
				`SELECT name FROM sqlite_master WHERE type = 'table'
				 AND name NOT LIKE 'sqlite%' AND name NOT LIKE '\\_cf%' ESCAPE '\\' ORDER BY name`,
			)
			.all<{ name: string }>();
		const rows = await database.batch<Row>(
			tables.results.map(({ name }) => database.prepare(`SELECT * FROM ${name}`)),
		);
		return new Map(tables.results.map(({ name }, index) => [name, rows[index].results]));
	}

	it("erases a household with its files once nobody has an account in it", async () => {
		const cabin = await buy(CARLA, [CARLA, DORA], 8000, "Leña", "cabin-kind-other");
		(await attachExpenseReceipt(CARLA, cabin.id, await store("receipts/cabin"), database)).unwrap();
		await pay(DORA, CARLA, cabin.id, 4000);
		await connectAssistant(CARLA);
		await insertDraft(DORA, "draft-cabin", "private");
		const cabinOnly = await dump();
		await fillHome();

		const empty = [...(await dump())].filter(
			([table, rows]) => rows.length === 0 && !NOT_HOUSEHOLD_TABLES.includes(table),
		);
		expect(empty.map(([table]) => table)).toEqual([]);

		const before = await dump();
		const ids = [
			HOME,
			"kind-other",
			...[ANA, BETO, SOL].map(({ participantId }) => participantId),
			...before.get("expenses")!.flatMap((row) => (row.household_id === HOME ? [row.id] : [])),
		];
		const mentionsHome = new RegExp(`(?<![\\w-])(${ids.join("|")})(?![\\w-])`);
		const filesBefore = await storedFiles();

		expect(await erase(SOL)).toBe("deleted");
		expect(await erase(BETO)).toBe("deleted");
		expect((await dump()).get("households")).toHaveLength(2);
		expect(await erase(ANA)).toBe("deleted");

		const after = await dump();
		const left = [...after].flatMap(([table, rows]) =>
			rows
				.filter((row) => table !== "file_deletions" && mentionsHome.test(JSON.stringify(row)))
				.map((row) => ({ row, table })),
		);
		expect(left).toEqual([]);
		const everything = JSON.stringify([...after]);
		for (const personal of ["Ana Soto", "Beto Rojas", "Sol Vega", "ana@", "beto@", "sol@"])
			expect(everything).not.toContain(personal);

		// The other household keeps every record, untouched.
		for (const [table, rows] of cabinOnly) {
			if (NOT_HOUSEHOLD_TABLES.includes(table)) continue;
			const theirs = rows.filter((row) => !mentionsHome.test(JSON.stringify(row)));
			expect(after.get(table)).toEqual(expect.arrayContaining(theirs));
		}
		expect(after.get("expenses")).toHaveLength(1);
		expect(after.get("oauth_refresh_tokens")).toHaveLength(2);

		expect((await deletePendingFiles(database, bindings.receipts)).unwrap().filesDeleted).toBe(
			filesBefore.length - 3,
		);
		expect(await storedFiles()).toEqual([
			`payment-proofs/${cabin.id}`,
			"receipts/cabin",
			"receipts/draft-cabin",
		]);
		expect((await dump()).get("file_deletions")).toEqual([]);
	});

	it("keeps the shared records of a household that continues, without saying who left", async () => {
		const { receipt, share } = await fillHome();
		await insertDraft(BETO, "draft-private", "private");
		await insertDraft(BETO, "draft-beto", "household");
		await insert("expense_drafts", {
			closed_at: AT,
			closed_by_user_id: BETO.userId,
			content: JSON.stringify({ name: "Ya publicado" }),
			created_at: AT,
			created_by_user_id: BETO.userId,
			household_id: HOME,
			id: "draft-published",
			published_expense_id: receipt.id,
			status: "published",
			updated_at: AT,
			updated_by_user_id: BETO.userId,
			visibility: "private",
		});
		await database.prepare("UPDATE household_bills SET draft_id = 'draft-published'").run();
		await insert("participant_bank_accounts", {
			account_number: "12345678",
			account_type: "Cuenta Vista",
			bank_name: "Banco de prueba",
			created_at: AT,
			participant_id: BETO.participantId,
			rut: "11.111.111-1",
			updated_at: AT,
		});
		await insert("account_sessions", {
			created_at: AT,
			device_label: "Chrome",
			expires_at: LATER,
			id: "session",
			last_seen_at: AT,
			session_version: 0,
			user_id: BETO.userId,
		});
		const debts = async () =>
			(
				await database
					.prepare(
						`SELECT id, participant_id, share_amount_minor, remaining_minor, status
						 FROM expense_shares ORDER BY id`,
					)
					.all()
			).results;
		const before = await debts();

		expect(await erase(BETO)).toBe("deleted");

		expect(await debts()).toEqual(before);
		const rows = await dump();
		const text = JSON.stringify([...rows].filter(([table]) => table !== "departure_statements"));
		for (const personal of ["Beto Rojas", "beto@", "11.111.111-1", "12345678"])
			expect(text).not.toContain(personal);
		const expense = (await findExpenseById(HOME, receipt.id, database)).unwrap()!;
		expect(expense.shares.map(({ participant }) => participant.name).sort()).toEqual([
			"Ana Soto",
			DELETED_ACCOUNT_NAME,
			"Sol Vega",
		]);
		expect(expense.shares.map(({ id }) => id)).not.toContain(share.id);

		// Only private drafts go. The one shared with the household is still theirs to finish.
		expect(rows.get("expense_drafts")!.map(({ id }) => id)).toEqual(["draft-shared", "draft-beto"]);
		expect(rows.get("household_bills")).toMatchObject([{ actual_minor: 1000, draft_id: null }]);
		expect(rows.get("file_deletions")).toMatchObject([{ object_key: "receipts/draft-private" }]);

		for (const table of ["account_sessions", "oauth_access_tokens", "oauth_refresh_tokens"])
			expect(rows.get(table)).toEqual([]);
		expect(rows.get("oauth_grants")).toMatchObject([{ revoked_at: expect.any(String) }]);
		expect(rows.get("monthly_budgets")).toMatchObject([{ owner_id: ANA.participantId }]);

		// The username and the email can be used again.
		await insertTestUser(database, {
			email: "beto@example.com",
			id: "user_other",
			participantId: "participant_other",
			username: "beto",
		});

		// The expense that settled Sol's departure does not name them either.
		expect(await erase(SOL)).toBe("deleted");
		const shared = [...(await dump())].filter(([table]) => table !== "departure_statements");
		expect(JSON.stringify(shared)).not.toContain("Sol Vega");
	});

	it("starts no summary for a household erased after its recipients were listed", async () => {
		const recipient = { householdId: HOME, userId: ANA.userId } as NotificationRecipient;
		for (const person of [SOL, BETO, ANA]) await erase(person);
		const started = startNotificationDelivery(database, recipient, "2026-06-20", new Date(AT));
		expect(await started).toBeNull();
	});

	it("waits for the last person with an account, including those who already left", async () => {
		await buy(ANA, [ANA, SOL], 6000, "Feria");
		await endHouseholdMembership(HOME, SOL.userId, database);
		await erase(BETO);
		expect(await erase(ANA)).toBe("deleted");
		// Sol still owes money to someone who deleted the account and can still see it.
		expect((await dump()).get("expenses")).toHaveLength(1);
		expect(await erase(SOL)).toBe("deleted");
		expect((await dump()).get("expenses")).toEqual([]);
	});

	it("covers every household of the person, and only theirs", async () => {
		(
			await createHousehold({ displayName: "Beto", name: "Taller", userId: BETO.userId }, database)
		).unwrap();
		await prepareTestMembership(database, {
			householdId: CABIN,
			participantId: "participant_beto_cabin",
			userId: BETO.userId,
		}).run();
		expect(await erase(BETO)).toBe("deleted");
		const households = (await dump()).get("households")!.map(({ id }) => id);
		expect(households.sort()).toEqual([CABIN, HOME].sort());
	});

	describe("refusals leave everything as it was", () => {
		async function refused(attempt: () => Promise<unknown>, outcome: string) {
			const before = await dump();
			expect(await attempt()).toBe(outcome);
			expect(await dump()).toEqual(before);
		}

		it("needs another look when a household that was staying would now be erased", async () => {
			const reviewed = await reviewErasures(ANA);
			for (const person of [SOL, BETO]) await erase(person);
			await refused(() => erase(ANA, PASSWORD, reviewed), "changed");
			expect(await erase(ANA)).toBe("deleted");
		});

		it("needs the current password", () => refused(() => erase(BETO, "otra"), "wrong_password"));

		it("does not leave other people without an admin", () =>
			refused(() => erase(ANA), "last_admin"));

		it("waits for the answer about a redirected payment only while others depend on it", async () => {
			const debt = async (payer: MemberActor, debtor: MemberActor, name: string) =>
				(await buy(payer, [debtor], 5000, name)).shares[0].id;
			await approveTestRedirect(
				database,
				[await debt(BETO, SOL, "Gas"), await debt(ANA, BETO, "Internet")],
				3000,
				AT,
			);
			await refused(() => erase(SOL), "pending_redirect");
			expect(await erase(BETO)).toBe("deleted");
		});

		it("deletes the account once when two requests arrive together", async () => {
			const outcomes = await Promise.all([erase(BETO), erase(BETO)]);
			expect(outcomes.sort()).toEqual(["deleted", "wrong_password"]);
		});
	});

	describe("request", () => {
		const request = (body: unknown, headers: Record<string, string> = {}) =>
			new Request("https://expenses.example/api/profile", {
				body: JSON.stringify(body),
				headers: { "cf-connecting-ip": "192.0.2.1", ...headers },
				method: "DELETE",
			});

		beforeEach(() => {
			(auth as unknown as Mock).mockResolvedValue({
				expires: LATER,
				sessionId: "",
				user: { displayName: "Ana", id: ANA.userId, username: "ana" },
			});
		});

		it("explains a refusal and removes the files once it succeeds", async () => {
			await insertDraft(ANA, "draft-ana", "private");
			const stay = { currentPassword: PASSWORD, erasedHouseholdIds: [] };
			const wrong = await deleteAccount(request({ ...stay, currentPassword: "otra" }));
			expect(wrong.status).toBe(400);
			expect(await wrong.json()).toMatchObject({
				errors: { currentPassword: [expect.any(String)] },
			});
			const alone = await deleteAccount(request(stay));
			expect(alone.status).toBe(409);
			expect(await alone.json()).toMatchObject({ code: "LAST_ADMIN" });

			await erase(BETO);
			await erase(SOL);
			const stale = await deleteAccount(request(stay));
			expect(stale.status).toBe(409);
			expect(await stale.json()).toMatchObject({ code: "DELETION_CHANGED" });
			const agreed = await deleteAccount(request({ ...stay, erasedHouseholdIds: [HOME] }));
			expect(agreed.status).toBe(204);
			await Promise.all(state.background);
			expect(await storedFiles()).toEqual([]);
		});

		it("cannot be made by a connected application or another site", async () => {
			const body = { currentPassword: PASSWORD, erasedHouseholdIds: [] };
			const connected = await deleteAccount(
				request(body, { authorization: `Bearer ${"a".repeat(43)}` }),
			);
			expect(connected.status).toBe(401);
			const elsewhere = await deleteAccount(request(body, { origin: "https://example.test" }));
			expect(elsewhere.status).toBe(401);
		});
	});
});
