import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LOGIN_ATTEMPT_LIMITS, LOGIN_LOCK_MS } from "@/lib/const/auth";
import { authenticateCredentials } from "@/lib/auth/authenticate";
import {
	clearUsernameLoginAttempts,
	isLoginBlocked,
	recordFailedLogin,
} from "@/lib/db/login-attempts";
import { hashPassword } from "@/lib/util/password";
import { insertTestUser } from "../fixtures/households";
import { createTestBindings, type TestBindings } from "../fixtures/miniflare";

const NOW = new Date("2026-07-09T12:00:00.000Z");

describe("credentials authentication and login limits", () => {
	let bindings: TestBindings;

	beforeEach(async () => {
		bindings = await createTestBindings();
		const passwordHash = await hashPassword("clave-de-prueba");
		await insertTestUser(bindings.database, {
			displayName: "Alvaro",
			id: "user_alvaro",
			participantId: "participant_alvaro",
			username: "alvaro",
		});
		await bindings.database
			.prepare("UPDATE app_users SET password_hash = ? WHERE id = ?")
			.bind(passwordHash, "user_alvaro")
			.run();
	});

	afterEach(async () => {
		await bindings.dispose();
	});

	it("authenticates an active user and clears their username failure window", async () => {
		await recordFailedLogin({
			clientAddress: "192.0.2.10",
			database: bindings.database,
			now: NOW,
			username: "alvaro",
		});
		const result = await authenticateCredentials({
			clientAddress: "192.0.2.10",
			database: bindings.database,
			now: NOW,
			password: "clave-de-prueba",
			username: " Alvaro ",
		});

		expect(result.ok).toBe(true);
		expect(result.val).toEqual({
			displayName: "Alvaro",
			id: "user_alvaro",
			sessionVersion: 0,
			username: "alvaro",
		});
		const usernameAttempts = await bindings.database
			.prepare("SELECT COUNT(*) AS count FROM login_attempts WHERE scope = 'username'")
			.first<{ count: number }>();
		expect(usernameAttempts?.count).toBe(0);
	});

	it("returns the same null result for a wrong password, unknown user, and disabled user", async () => {
		const wrong = await authenticateCredentials({
			clientAddress: "192.0.2.11",
			database: bindings.database,
			now: NOW,
			password: "clave-incorrecta",
			username: "alvaro",
		});
		const unknown = await authenticateCredentials({
			clientAddress: "192.0.2.12",
			database: bindings.database,
			now: NOW,
			password: "clave-incorrecta",
			username: "no-existe",
		});
		await bindings.database
			.prepare("UPDATE app_users SET disabled_at = ? WHERE id = ?")
			.bind(NOW.toISOString(), "user_alvaro")
			.run();
		const disabled = await authenticateCredentials({
			clientAddress: "192.0.2.13",
			database: bindings.database,
			now: NOW,
			password: "clave-de-prueba",
			username: "alvaro",
		});

		expect(wrong.ok && wrong.val).toBeNull();
		expect(unknown.ok && unknown.val).toBeNull();
		expect(disabled.ok && disabled.val).toBeNull();
	});

	it("locks an account long before the address that other people share", async () => {
		const { database } = bindings;
		const fail = async (username: string) =>
			(
				await recordFailedLogin({ clientAddress: "192.0.2.20", database, now: NOW, username })
			).unwrap();
		const blocked = async (username: string, clientAddress: string) =>
			(await isLoginBlocked({ clientAddress, database, now: NOW, username })).unwrap();

		for (let attempt = 0; attempt < LOGIN_ATTEMPT_LIMITS.username; attempt += 1)
			await fail("alvaro");
		expect(await blocked("alvaro", "192.0.2.99")).toBe(true);
		expect(await blocked("camila", "192.0.2.20")).toBe(false);

		// One guess for each of many accounts never locks an account, so the address has to stop it.
		for (
			let attempt = LOGIN_ATTEMPT_LIMITS.username;
			attempt < LOGIN_ATTEMPT_LIMITS.ip;
			attempt += 1
		)
			await fail(`persona-${attempt}`);
		expect(await blocked("camila", "192.0.2.20")).toBe(true);
		expect(await blocked("camila", "192.0.2.99")).toBe(false);
	});

	it("allows attempts after the lock expires and can clear only the username scope", async () => {
		for (let attempt = 0; attempt < LOGIN_ATTEMPT_LIMITS.ip; attempt += 1) {
			await recordFailedLogin({
				clientAddress: "192.0.2.30",
				database: bindings.database,
				now: NOW,
				username: "alvaro",
			});
		}
		await clearUsernameLoginAttempts("alvaro", bindings.database);
		const afterClear = await isLoginBlocked({
			clientAddress: "192.0.2.99",
			database: bindings.database,
			now: NOW,
			username: "alvaro",
		});
		const afterExpiry = await isLoginBlocked({
			clientAddress: "192.0.2.30",
			database: bindings.database,
			now: new Date(NOW.getTime() + LOGIN_LOCK_MS + 1000),
			username: "another-user",
		});

		expect(afterClear.ok && afterClear.val).toBe(false);
		expect(afterExpiry.ok && afterExpiry.val).toBe(false);
	});
});
