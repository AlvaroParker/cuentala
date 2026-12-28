import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	createGrantAndAuthorizationCode,
	createOAuthClient,
	findAccessTokenPrincipal,
	findAuthorizationCode,
	findOAuthClient,
	findRefreshToken,
	redeemAuthorizationCode,
	revokeOAuthGrantForUser,
	revokeOAuthToken,
	rotateRefreshToken,
} from "@/lib/db/oauth";
import { createOAuthCredential, sha256Base64Url } from "@/lib/oauth/crypto";
import { TEST_HOUSEHOLD_ID } from "../fixtures/constants";
import { insertTestUser } from "../fixtures/households";
import { createTestBindings, type TestBindings } from "../fixtures/miniflare";

const now = new Date("2026-07-12T12:00:00.000Z");
const resource = "https://expenses.example";

describe("OAuth storage lifecycle", () => {
	let bindings: TestBindings;

	beforeEach(async () => {
		bindings = await createTestBindings();
		await insertTestUser(bindings.database, {
			displayName: "OAuth User",
			id: "oauth-user",
			participantId: "participant_alvaro",
		});
	});

	afterEach(async () => bindings.dispose());

	async function createCode() {
		const clientResult = await createOAuthClient(
			{
				clientSecretHash: null,
				grantTypes: ["authorization_code", "refresh_token"],
				name: "Assistant",
				redirectUris: ["https://client.example/callback"],
				responseTypes: ["code"],
				tokenEndpointAuthMethod: "none",
			},
			bindings.database,
			now,
		);
		expect(clientResult.ok).toBe(true);
		if (clientResult.err) throw clientResult.val;
		const code = createOAuthCredential();
		const codeHash = await sha256Base64Url(code);
		const grantResult = await createGrantAndAuthorizationCode(
			{
				clientId: clientResult.val.id,
				codeChallenge: "a".repeat(43),
				codeHash,
				householdId: TEST_HOUSEHOLD_ID,
				redirectUri: "https://client.example/callback",
				resource,
				scopes: ["expenses:read", "offline_access"],
				userId: "oauth-user",
			},
			bindings.database,
			now,
		);
		expect(grantResult.ok).toBe(true);
		if (grantResult.err) throw grantResult.val;
		if (!grantResult.val) throw new Error("Grant was not created.");
		const record = (await findAuthorizationCode(codeHash, bindings.database, now)).unwrap();
		if (!record) throw new Error("Missing authorization code.");
		const redeem = async (accessToken: string, refreshToken?: string) =>
			(
				await redeemAuthorizationCode(
					record,
					{
						accessTokenHash: await sha256Base64Url(accessToken),
						refreshTokenHash: refreshToken ? await sha256Base64Url(refreshToken) : undefined,
					},
					bindings.database,
					now,
				)
			).unwrap();
		return { client: clientResult.val, code, codeHash, grant: grantResult.val, record, redeem };
	}

	it("stores only hashes and consumes authorization codes once", async () => {
		const fixture = await createCode();
		const storedClient = await findOAuthClient(fixture.client.id, bindings.database);
		if (storedClient.err) throw storedClient.val;
		expect(storedClient.val?.name).toBe("Assistant");
		expect(fixture.record.grantId).toBe(fixture.grant.grantId);
		expect(await fixture.redeem("first-access")).toBe(true);
		expect(await fixture.redeem("second-access")).toBe(false);
		expect(
			(await findAuthorizationCode(fixture.codeHash, bindings.database, now)).unwrap(),
		).toBeNull();
		const raw = await bindings.database
			.prepare("SELECT code_hash FROM oauth_authorization_codes WHERE id = ?")
			.bind(fixture.grant.codeId)
			.first<{ code_hash: string }>();
		expect(raw?.code_hash).toBe(fixture.codeHash);
		expect(raw?.code_hash).not.toBe(fixture.code);
	});

	it("validates access token audience and immediate grant revocation", async () => {
		const fixture = await createCode();
		const accessToken = "access-token";
		expect(await fixture.redeem(accessToken)).toBe(true);
		const principal = await findAccessTokenPrincipal(
			await sha256Base64Url(accessToken),
			resource,
			bindings.database,
			now,
		);
		if (principal.err) throw principal.val;
		expect(principal.val).toMatchObject({
			householdId: TEST_HOUSEHOLD_ID,
			householdRole: "member",
			participantId: "participant_alvaro",
		});
		expect(
			(
				await findAccessTokenPrincipal(
					await sha256Base64Url(accessToken),
					"https://other.example",
					bindings.database,
					now,
				)
			).val,
		).toBeNull();
		await revokeOAuthGrantForUser(fixture.grant.grantId, "oauth-user", bindings.database, now);
		expect(
			(
				await findAccessTokenPrincipal(
					await sha256Base64Url(accessToken),
					resource,
					bindings.database,
					now,
				)
			).val,
		).toBeNull();
	});

	it("honors credentials only while the account is an active member of the grant household", async () => {
		const fixture = await createCode();
		const accessToken = "member-access-token";
		const refreshToken = "member-refresh-token";
		expect(await fixture.redeem(accessToken, refreshToken)).toBe(true);
		const pending = await createCode();
		// Ends the membership directly so outstanding credentials are not revoked as a side effect.
		await bindings.database
			.prepare("UPDATE participants SET active = 0, left_at = ? WHERE user_id = ?")
			.bind(now.toISOString(), "oauth-user")
			.run();

		const principal = await findAccessTokenPrincipal(
			await sha256Base64Url(accessToken),
			resource,
			bindings.database,
			now,
		);
		expect(principal.ok && principal.val).toBeNull();
		expect(
			(await findAuthorizationCode(pending.codeHash, bindings.database, now)).unwrap(),
		).toBeNull();
		// Membership ended between code lookup and the atomic redemption.
		expect(await pending.redeem("former-member-access")).toBe(false);
		const refresh = await findRefreshToken(await sha256Base64Url(refreshToken), bindings.database);
		if (refresh.err) throw refresh.val;
		if (!refresh.val) throw new Error("Missing refresh token");
		const rotated = await rotateRefreshToken(
			refresh.val,
			{
				accessTokenHash: await sha256Base64Url("former-member-access"),
				refreshTokenHash: await sha256Base64Url("former-member-refresh"),
				scopes: ["expenses:read", "offline_access"],
			},
			bindings.database,
			now,
		);
		expect(rotated.val).toEqual({ kind: "invalid" });
		const regranted = await createGrantAndAuthorizationCode(
			{
				clientId: fixture.client.id,
				codeChallenge: "a".repeat(43),
				codeHash: await sha256Base64Url("second-code"),
				householdId: TEST_HOUSEHOLD_ID,
				redirectUri: "https://client.example/callback",
				resource,
				scopes: ["expenses:read"],
				userId: "oauth-user",
			},
			bindings.database,
			now,
		);
		expect(regranted.ok && regranted.val).toBeNull();
	});

	it("rotates refresh tokens and revokes the family on reuse", async () => {
		const fixture = await createCode();
		const firstRefresh = "refresh-token-one";
		expect(await fixture.redeem("initial-access", firstRefresh)).toBe(true);
		const current = await findRefreshToken(await sha256Base64Url(firstRefresh), bindings.database);
		if (current.err) throw current.val;
		expect(current.val).not.toBeNull();
		if (!current.val) throw new Error("Missing refresh token");
		const rotated = await rotateRefreshToken(
			current.val,
			{
				accessTokenHash: await sha256Base64Url("next-access"),
				refreshTokenHash: await sha256Base64Url("refresh-token-two"),
				scopes: ["expenses:read", "offline_access"],
			},
			bindings.database,
			new Date(now.getTime() + 1_000),
		);
		expect(rotated.val).toEqual({ kind: "rotated" });
		const predecessor = await findRefreshToken(
			await sha256Base64Url(firstRefresh),
			bindings.database,
		);
		if (predecessor.err) throw predecessor.val;
		if (!predecessor.val) throw new Error("Missing predecessor");
		const reused = await rotateRefreshToken(
			predecessor.val,
			{
				accessTokenHash: await sha256Base64Url("bad-access"),
				refreshTokenHash: await sha256Base64Url("bad-refresh"),
				scopes: ["expenses:read", "offline_access"],
			},
			bindings.database,
			new Date(now.getTime() + 2_000),
		);
		expect(reused.val).toEqual({ kind: "reuse" });
		const family = await bindings.database
			.prepare(
				"SELECT COUNT(*) AS count FROM oauth_refresh_tokens WHERE family_id = ? AND revoked_at IS NOT NULL",
			)
			.bind(current.val.family_id)
			.first<{ count: number }>();
		expect(family?.count).toBe(2);
	});

	it("revokes refresh families through the generic revocation operation", async () => {
		const fixture = await createCode();
		const refresh = "revocable-refresh";
		expect(await fixture.redeem("revocable-access", refresh)).toBe(true);
		await revokeOAuthToken(await sha256Base64Url(refresh), bindings.database, now);
		const token = await findRefreshToken(await sha256Base64Url(refresh), bindings.database);
		if (token.err) throw token.val;
		expect(token.val?.revoked_at).toBe(now.toISOString());
	});
});
