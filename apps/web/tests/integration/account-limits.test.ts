import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import { Ok } from "ts-results";
import { POST as createExpense } from "@/app/api/expenses/route";
import { GET as exportData } from "@/app/api/exports/route";
import { PUT as changeEmail } from "@/app/api/profile/email/route";
import { PATCH as changeProfile } from "@/app/api/profile/route";
import { auth } from "@/auth";
import {
	EMAIL_CHANGE_HOURLY_LIMIT,
	EXPENSE_EMAIL_HOURLY_LIMIT,
	EXPORT_HOURLY_LIMIT,
	PROFILE_CHANGE_HOURLY_LIMIT,
	UPLOAD_HOURLY_LIMIT,
} from "@/lib/const/account-limits";
import { attachExpenseReceipt, detachExpenseReceipt, findExpenseReceipt } from "@/lib/db/receipts";
import { findAccessTokenPrincipal } from "@/lib/db/oauth";
import { createExpenseForActor } from "@/lib/services/expenses";
import { attachReviewedReceipt } from "@/lib/services/files";
import type { MemberActor } from "@/lib/types/actor";
import type { OAuthScope } from "@/lib/types/oauth";
import { REPLACES_NO_RECEIPT } from "@/lib/types/receipt";
import { hashPassword } from "@/lib/util/password";
import { TEST_HOUSEHOLD_ID } from "../fixtures/constants";
import { PNG_BYTES } from "../fixtures/files";
import { insertTestUser } from "../fixtures/households";
import { createTestBindings, type TestBindings } from "../fixtures/miniflare";

const state = vi.hoisted(() => ({
	database: undefined as D1Database | undefined,
	limiter: undefined as RateLimit | undefined,
	receipts: undefined as R2Bucket | undefined,
}));
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/db/oauth", async (original) => ({
	...(await original<typeof import("@/lib/db/oauth")>()),
	findAccessTokenPrincipal: vi.fn(),
}));
vi.mock("@/lib/db/bindings", () => ({
	getBindings: () => ({
		APP_BASE_URL: "https://expenses.example",
		CONNECTED_APP_RATE_LIMITER: state.limiter,
		DB: state.database,
		RECEIPTS: state.receipts,
		RESEND_API_KEY: "",
		RESEND_FROM_EMAIL: "",
	}),
	getDatabase: () => state.database,
}));

const PASSWORD = "clave-de-prueba-larga";
const EXPENSE = {
	amountMinor: 9000,
	currency: "CLP" as const,
	expenseDate: "2026-07-11",
	kindId: "kind-other",
	name: "Feria",
	paidByParticipantId: "participant_alvaro",
	participantIds: ["participant_alvaro", "participant_camila"],
};
const ANA: MemberActor = {
	householdId: TEST_HOUSEHOLD_ID,
	participantId: "participant_alvaro",
	userId: "ana",
};

describe("limits per account", () => {
	let bindings: TestBindings;
	let database: D1Database;

	beforeEach(async () => {
		bindings = await createTestBindings();
		database = bindings.database;
		state.database = database;
		state.receipts = bindings.receipts;
		state.limiter = undefined;
		for (const [id, participantId] of [
			["ana", "participant_alvaro"],
			["bruno", "participant_camila"],
		] as const)
			await insertTestUser(database, {
				email: `${id}@example.com`,
				id,
				participantId,
				role: "admin",
			});
		await database
			.prepare("UPDATE app_users SET password_hash = ?, verified_email = email")
			.bind(await hashPassword(PASSWORD))
			.run();
		signIn("ana");
	});

	afterEach(async () => bindings.dispose());

	function signIn(id: string) {
		(auth as unknown as Mock).mockResolvedValue({
			expires: "2099-01-01T00:00:00.000Z",
			sessionId: "",
			user: { displayName: id, id, username: id },
		});
	}

	const send = (method: string, body?: unknown, headers: Record<string, string> = {}, query = "") =>
		new Request(`https://expenses.example/api${query}`, {
			body: body === undefined ? undefined : JSON.stringify(body),
			headers: { "content-type": "application/json", ...headers },
			method,
		});

	/** Leaves every counter as if the account had just used up its hour. */
	async function useUp(attempt: () => Promise<unknown>, limit: number) {
		await attempt();
		await database.prepare("UPDATE account_rate_limits SET attempt_count = ?").bind(limit).run();
	}

	it("stops an account from testing which emails and usernames exist", async () => {
		const tryEmail = () =>
			changeEmail(send("PUT", { currentPassword: PASSWORD, email: "bruno@example.com" }));
		expect((await tryEmail()).status).toBe(409);
		await useUp(tryEmail, EMAIL_CHANGE_HOURLY_LIMIT);
		const limited = await tryEmail();
		expect(limited.status).toBe(429);
		expect(limited.headers.get("retry-after")).toBe("3600");

		const tryUsername = () =>
			changeProfile(send("PATCH", { displayName: "Ana", username: "bruno" }));
		expect((await tryUsername()).status).toBe(409);
		await useUp(tryUsername, PROFILE_CHANGE_HOURLY_LIMIT);
		expect((await tryUsername()).status).toBe(429);

		signIn("bruno");
		const other = await changeProfile(send("PATCH", { displayName: "Bruno", username: "bruno" }));
		expect(other.status).toBe(204);
	});

	it("limits exports", async () => {
		const download = () => exportData(send("GET", undefined, {}, "/exports?scope=personal"));
		await useUp(async () => (await download()).arrayBuffer(), EXPORT_HOURLY_LIMIT);
		expect((await download()).status).toBe(429);
	});

	it("keeps recording expenses but stops emailing the household about them", async () => {
		const sent = vi.fn(async () => new Response(null, { status: 200 }));
		const record = () =>
			createExpenseForActor(
				EXPENSE,
				{ ...ANA, displayName: "Ana" },
				{
					database,
					email: {
						apiKey: "fixture",
						appBaseUrl: "https://expenses.example",
						fetcher: sent,
						from: "avisos@example.test",
					},
				},
			);
		expect(await record()).toMatchObject({ kind: "created", notification: "sent" });
		await useUp(record, EXPENSE_EMAIL_HOURLY_LIMIT);
		sent.mockClear();
		expect(await record()).toMatchObject({ kind: "created", notification: "skipped" });
		expect(sent).not.toHaveBeenCalled();
	});

	describe("files", () => {
		async function recordExpense() {
			const response = await createExpense(send("POST", EXPENSE));
			expect(response.status).toBe(201);
			return ((await response.json()) as { id: string }).id;
		}

		it("stops storing uploads without touching the files already there", async () => {
			const upload = async () =>
				attachReviewedReceipt(
					ANA,
					await recordExpense(),
					{ bytes: PNG_BYTES, contentType: "image/png", filename: "boleta.png" },
					REPLACES_NO_RECEIPT,
				);
			expect(await upload()).toEqual({ kind: "attached" });
			await useUp(upload, UPLOAD_HOURLY_LIMIT);
			const before = (await bindings.receipts.list()).objects.length;
			expect(await upload()).toEqual({ kind: "failed" });
			expect((await bindings.receipts.list()).objects).toHaveLength(before);
		});

		it("does not detach a receipt that replaced the one being removed", async () => {
			const id = await recordExpense();
			const receipt = (objectKey: string) =>
				({ contentType: "image/png", filename: "boleta.png", objectKey, sizeBytes: 10 }) as const;
			await attachExpenseReceipt(ANA, id, receipt("receipts/first"));
			let raced = false;
			const racing = {
				prepare(sql: string) {
					const statement = database.prepare(sql);
					if (raced || !sql.startsWith("UPDATE expenses SET receipt_object_key = NULL"))
						return statement;
					raced = true;
					return {
						bind: (...values: unknown[]) => ({
							async run() {
								await attachExpenseReceipt(ANA, id, receipt("receipts/second"));
								return statement.bind(...values).run();
							},
						}),
					};
				},
			} as unknown as D1Database;
			expect((await detachExpenseReceipt(ANA, id, racing)).unwrap()).toEqual({
				found: false,
				objectKey: null,
			});
			const kept = (await findExpenseReceipt(TEST_HOUSEHOLD_ID, id)).unwrap();
			expect(kept?.objectKey).toBe("receipts/second");
		});
	});

	describe("connected applications", () => {
		const bearer = { authorization: `Bearer ${"a".repeat(43)}` };

		function connect(scopes: OAuthScope[]) {
			vi.mocked(findAccessTokenPrincipal).mockResolvedValue(
				Ok({
					clientId: "client",
					consentedScopes: scopes,
					displayName: "Ana",
					grantId: "grant",
					householdId: TEST_HOUSEHOLD_ID,
					householdName: "Casa de prueba",
					householdRole: "admin",
					participantId: "participant_alvaro",
					resource: "https://expenses.example",
					scopes,
					userId: "ana",
					username: "ana",
				}),
			);
		}

		it("slows down one person's applications without affecting anyone else", async () => {
			connect(["expenses:write"]);
			const limit = vi.fn(async ({ key }: RateLimitOptions) => ({ success: key !== "ana" }));
			state.limiter = { limit };
			const response = await createExpense(send("POST", EXPENSE, bearer));
			expect(response.status).toBe(429);
			expect(response.headers.get("retry-after")).toBe("60");
			expect(limit).toHaveBeenCalledWith({ key: "ana" });
			// The website does not go through this limit.
			expect((await createExpense(send("POST", EXPENSE))).status).toBe(201);
		});

		it("does not describe similar expenses to an application that may only write", async () => {
			await createExpense(send("POST", EXPENSE));
			const similar = () =>
				createExpense(send("POST", { ...EXPENSE, idempotencyKey: crypto.randomUUID() }, bearer));
			connect(["expenses:write"]);
			const blind = await similar();
			expect(blind.status).toBe(409);
			expect(await blind.json()).toMatchObject({ code: "POSSIBLE_DUPLICATE", duplicates: [] });
			connect(["expenses:read", "expenses:write"]);
			expect(await (await similar()).json()).toMatchObject({
				duplicates: [{ name: "Feria" }],
			});
		});
	});
});
