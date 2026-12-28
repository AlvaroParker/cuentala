import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ authenticateRequestActor: vi.fn() }));

vi.mock("@/lib/auth/actor", () => ({
	authenticateRequestActor: mocks.authenticateRequestActor,
}));
vi.mock("@/lib/oauth/metadata", () => ({
	getOAuthOrigin: () => "https://expenses.example",
}));

import { DELETE, GET, POST } from "@/app/mcp/route";

describe("MCP Streamable HTTP route", () => {
	beforeEach(() => mocks.authenticateRequestActor.mockReset());

	it("returns protocol-compliant 405 responses for unused streaming methods", () => {
		for (const response of [GET(), DELETE()]) {
			expect(response.status).toBe(405);
			expect(response.headers.get("allow")).toBe("POST");
		}
	});

	it("rejects mismatched Host and supplied Origin before authentication", async () => {
		const badHost = await POST(
			new Request("https://expenses.example/mcp", {
				headers: { host: "attacker.example" },
				method: "POST",
			}),
		);
		expect(badHost.status).toBe(400);
		const badOrigin = await POST(
			new Request("https://expenses.example/mcp", {
				headers: { host: "expenses.example", origin: "https://attacker.example" },
				method: "POST",
			}),
		);
		expect(badOrigin.status).toBe(403);
		expect(mocks.authenticateRequestActor).not.toHaveBeenCalled();
	});

	it("challenges unauthenticated callers with protected-resource metadata", async () => {
		mocks.authenticateRequestActor.mockResolvedValue({ kind: "unauthenticated" });
		const response = await POST(
			new Request("https://expenses.example/mcp", {
				headers: { host: "expenses.example" },
				method: "POST",
			}),
		);
		expect(response.status).toBe(401);
		expect(response.headers.get("www-authenticate")).toContain(
			"/.well-known/oauth-protected-resource",
		);
	});

	it("allows an authenticated client to fall back to initialization and discover tools", async () => {
		mocks.authenticateRequestActor.mockResolvedValue({
			actor: {
				clientId: "client",
				consentedScopes: new Set(["expenses:read"]),
				displayName: "Alvaro",
				grantId: "grant",
				householdId: "household_test",
				householdName: "Casa de prueba",
				householdRole: "member",
				participantId: "participant_alvaro",
				scopes: new Set(["expenses:read"]),
				source: "oauth",
				userId: "user",
				username: "alvaro",
			},
			kind: "authenticated",
		});
		function post(body: object, headers: Record<string, string> = {}) {
			return POST(
				new Request("https://expenses.example/mcp", {
					body: JSON.stringify({ jsonrpc: "2.0", ...body }),
					headers: {
						accept: "application/json, text/event-stream",
						authorization: `Bearer ${"a".repeat(43)}`,
						"content-type": "application/json",
						host: "expenses.example",
						...headers,
					},
					method: "POST",
				}),
			);
		}

		const clientInfo = { name: "test", version: "1.0.0" };
		// SDK 1.x only supports the initialize handshake. A legacy 400 tells
		// a client that speaks both protocols to retry with initialize.
		const probe = await post(
			{
				id: 1,
				method: "server/discover",
				params: {
					_meta: {
						"io.modelcontextprotocol/protocolVersion": "2026-07-28",
						"io.modelcontextprotocol/clientInfo": clientInfo,
						"io.modelcontextprotocol/clientCapabilities": {},
					},
				},
			},
			{ "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "server/discover" },
		);
		expect(probe.status).toBe(400);
		expect(await probe.json()).toMatchObject({ error: { code: -32000 } });

		const protocolVersion = "2025-11-25";
		const init = await post({
			id: 2,
			method: "initialize",
			params: { capabilities: {}, clientInfo, protocolVersion },
		});
		expect(init.status).toBe(200);
		expect(await init.json()).toMatchObject({
			result: { protocolVersion, serverInfo: { name: "gastos-compartidos" } },
		});
		const headers = { "MCP-Protocol-Version": protocolVersion };
		const ready = await post({ method: "notifications/initialized" }, headers);
		expect(ready.status).toBe(202);
		const list = await post({ id: 3, method: "tools/list", params: {} }, headers);
		expect(list.status).toBe(200);
		expect(await list.json()).toMatchObject({
			result: {
				tools: expect.arrayContaining([
					expect.objectContaining({ name: "record_bill_observation" }),
				]),
			},
		});
	});
});
