import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ auth: vi.fn(), database: null as D1Database | null }));

vi.mock("@/auth", () => ({ auth: state.auth }));
vi.mock("@/lib/db/bindings", () => ({
	getBindings: () => ({ APP_BASE_URL: "https://expenses.example", DB: state.database }),
	getDatabase: () => {
		if (!state.database) throw new Error("Missing test database");
		return state.database;
	},
}));

import { GET as listGrants } from "@/app/api/oauth/grants/route";
import { DELETE as disconnectGrant } from "@/app/api/oauth/grants/[id]/route";
import { findAccessTokenPrincipal } from "@/lib/db/oauth";
import { sha256Base64Url } from "@/lib/oauth/crypto";
import { issueTestToken } from "../fixtures/oauth";
import { TEST_HOUSEHOLD_ID } from "../fixtures/constants";
import { insertTestUser } from "../fixtures/households";
import { createTestBindings, type TestBindings } from "../fixtures/miniflare";

describe("session-only connected application management", () => {
	let bindings: TestBindings;
	let clientId: string;
	let grantId: string;
	let rawToken: string;

	beforeEach(async () => {
		bindings = await createTestBindings();
		state.database = bindings.database;
		state.auth.mockReset();
		state.auth.mockResolvedValue({
			user: {
				displayName: "Grant User",
				id: "grant-user",
				username: "grant-user",
			},
		});
		await insertTestUser(bindings.database, {
			displayName: "Grant User",
			id: "grant-user",
			participantId: "participant_alvaro",
		});
		({
			clientId,
			grantId,
			token: rawToken,
		} = await issueTestToken({
			householdId: TEST_HOUSEHOLD_ID,
			scopes: ["expenses:read"],
			userId: "grant-user",
		}));
	});

	afterEach(async () => {
		state.database = null;
		await bindings.dispose();
	});

	it("lists safe client metadata but rejects bearer access even with a valid cookie session", async () => {
		const response = await listGrants(new Request("https://expenses.example/api/oauth/grants"));
		expect(response.status).toBe(200);
		const body = (await response.json()) as { grants: Record<string, unknown>[] };
		expect(body.grants).toEqual([
			expect.objectContaining({
				clientId,
				clientName: "Connected Assistant",
				householdName: "Casa de prueba",
				scopes: ["expenses:read"],
			}),
		]);
		expect(JSON.stringify(body)).not.toMatch(/token|secret|hash/i);

		const bearer = await listGrants(
			new Request("https://expenses.example/api/oauth/grants", {
				headers: { authorization: `Bearer ${rawToken}` },
			}),
		);
		expect(bearer.status).toBe(401);
	});

	it("refuses bearer and cross-origin requests to disconnect a grant even with a session", async () => {
		const url = `https://expenses.example/api/oauth/grants/${grantId}`;
		for (const headers of [
			new Headers({ authorization: `Bearer ${rawToken}` }),
			new Headers({ origin: "https://other.example" }),
		]) {
			const response = await disconnectGrant(new Request(url, { method: "DELETE", headers }), {
				params: Promise.resolve({ id: grantId }),
			});
			expect(response.status).toBe(401);
		}
		expect(state.auth).not.toHaveBeenCalled();
	});

	it("disconnects an owned grant and invalidates its unexpired access token", async () => {
		const response = await disconnectGrant(
			new Request(`https://expenses.example/api/oauth/grants/${grantId}`, { method: "DELETE" }),
			{ params: Promise.resolve({ id: grantId }) },
		);
		expect(response.status).toBe(204);
		const principal = await findAccessTokenPrincipal(
			await sha256Base64Url(rawToken),
			"https://expenses.example",
			bindings.database,
		);
		if (principal.err) throw principal.val;
		expect(principal.val).toBeNull();
	});
});
