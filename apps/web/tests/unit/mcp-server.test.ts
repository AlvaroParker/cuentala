import { afterEach, describe, expect, it, vi } from "vitest";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { ListToolsResultSchema, type Tool } from "@modelcontextprotocol/sdk/types.js";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";

const mocks = vi.hoisted(() => ({ createExpenseTool: vi.fn() }));

vi.mock("@/lib/mcp/tools", () => ({
	createExpenseTool: mocks.createExpenseTool,
}));

import { createExpenseMcpServer } from "@/lib/mcp/server";
import type { OAuthActor } from "@/lib/types/actor";
import type { OAuthScope } from "@/lib/types/oauth";

// Python jsonschema rejects Unicode property escapes that JavaScript accepts.
// Check patterns as Ajv compiles them, including those in nested objects and unions.
function portableRegExp(pattern: string, flags: string) {
	if (/\\[pP]\{/.test(pattern))
		throw new Error("Non-portable Unicode property escape in " + pattern);
	return new RegExp(pattern, flags);
}
portableRegExp.code = "RegExp";

const actor: OAuthActor = {
	clientId: "client",
	consentedScopes: new Set(["expenses:read", "expenses:write", "reimbursements:write"]),
	displayName: "Alvaro",
	grantId: "grant",
	householdId: "household",
	householdName: "Casa",
	householdRole: "member",
	participantId: "participant_alvaro",
	scopes: new Set(["expenses:read", "expenses:write", "reimbursements:write"]),
	source: "oauth",
	userId: "user",
	username: "alvaro",
};

describe("MCP server definition", () => {
	const closers: (() => Promise<void>)[] = [];
	afterEach(async () => {
		mocks.createExpenseTool.mockReset();
		await Promise.all(closers.splice(0).map((close) => close()));
	});

	async function request(body: unknown) {
		const server = createExpenseMcpServer(actor);
		const transport = new WebStandardStreamableHTTPServerTransport({
			enableJsonResponse: true,
			sessionIdGenerator: undefined,
		});
		await server.connect(transport);
		closers.push(() => server.close());
		return transport.handleRequest(
			new Request("https://expenses.example/mcp", {
				body: JSON.stringify(body),
				headers: {
					accept: "application/json, text/event-stream",
					"content-type": "application/json",
					"mcp-protocol-version": "2025-06-18",
				},
				method: "POST",
			}),
		);
	}

	it("initializes in stateless JSON mode", async () => {
		const response = await request({
			id: 1,
			jsonrpc: "2.0",
			method: "initialize",
			params: {
				capabilities: {},
				clientInfo: { name: "test", version: "1.0.0" },
				protocolVersion: "2025-06-18",
			},
		});
		expect(response.status).toBe(200);
		expect(response.headers.get("content-type")).toContain("application/json");
		const body = (await response.json()) as {
			result: { instructions: string; serverInfo: { name: string; title: string } };
		};
		expect(body.result.serverInfo).toMatchObject({ name: "cuentala", title: "Cuentala" });
		expect(body.result.instructions).toMatch(/no mueve dinero/);
	});

	async function listTools() {
		const response = await request({ id: 1, jsonrpc: "2.0", method: "tools/list", params: {} });
		expect(response.status).toBe(200);
		const { result } = (await response.json()) as {
			result: { tools: (Tool & { securitySchemes: unknown })[] };
		};
		// Check SDK compatibility, then inspect the raw descriptors. Parsing drops
		// extensions such as top-level securitySchemes.
		ListToolsResultSchema.parse(result);
		return result.tools;
	}

	it("exports portable input and output schemas for every tool over HTTP", async () => {
		const tools = await listTools();
		const ajv = addFormats(new Ajv2020({ strict: true, code: { regExp: portableRegExp } }));
		for (const tool of tools) {
			expect(tool.name).toMatch(/^[A-Za-z0-9_.-]{1,128}$/);
			expect(tool.title?.trim(), tool.name).toBeTruthy();
			expect(tool.description?.trim(), tool.name).toBeTruthy();
			for (const key of ["inputSchema", "outputSchema"] as const) {
				const label = `${tool.name}.${key}`;
				const schema = tool[key];
				expect(schema, label).toMatchObject({ type: "object" });
				expect(() => ajv.compile(schema!), label).not.toThrow();
			}
			const validate = ajv.compile(tool.outputSchema!);
			expect(validate({ code: "INSUFFICIENT_SCOPE", message: "Falta autorizar." }), tool.name).toBe(
				true,
			);
			expect(validate({}), tool.name).toBe(false);
		}
	});

	it("accepts earlier Workers' spending reports without making other totals optional", async () => {
		const tools = await listTools();
		// A client with these definitions may briefly receive an earlier Worker's reply.
		type Fields = { required: string[]; properties: Record<string, unknown> };
		const spending = tools.find((t) => t.name === "get_my_spending_report")!;
		const [success] = spending.outputSchema!.anyOf as [
			{ properties: { report: Fields & { properties: { categories: { items: Fields } } } } },
		];
		const { report } = success.properties;
		for (const schema of [report, report.properties.categories.items]) {
			expect(schema.required).toContain("reimbursedAmountMinor");
			for (const field of ["offsetToPayAmountMinor", "offsetToReceiveAmountMinor"]) {
				expect(schema.properties).toHaveProperty(field);
				expect(schema.required).not.toContain(field);
			}
		}
	});

	it("publishes the expected OAuth scopes, side effects and file parameters on the wire", async () => {
		const tools = await listTools();
		type Policy = [scopes: OAuthScope[], effect: "read" | "add" | "change", file?: "receipt"];
		const policies: Record<string, Policy> = {
			get_expense_reference_data: [["expenses:read"], "read"],
			get_my_balance: [["expenses:read"], "read"],
			list_expenses: [["expenses:read"], "read"],
			configure_expense_expectation: [["expenses:write"], "change"],
			list_household_bills: [["bills:read"], "read"],
			record_bill_observation: [["bills:observe"], "change"],
			list_expected_expenses: [["expenses:read"], "read"],
			get_expense_history: [["expenses:read"], "read"],
			get_expense: [["expenses:read"], "read"],
			search_expense_items: [["expenses:read"], "read"],
			get_product_history: [["expenses:read"], "read"],
			find_duplicate_expenses: [["expenses:read"], "read"],
			preview_expense_split: [["expenses:read"], "read"],
			create_expense: [["expenses:write"], "change", "receipt"],
			set_my_payment_status: [["reimbursements:write"], "change"],
			update_my_open_share_amount: [["reimbursements:write"], "change"],
			preview_expense_update: [["expenses:read"], "read"],
			update_expense: [["expenses:write"], "change"],
			restore_expense: [["expenses:write"], "change"],
			delete_expense: [["expenses:write"], "change"],
			attach_expense_receipt: [["expenses:write"], "change", "receipt"],
			remove_expense_receipt: [["expenses:write"], "change"],
			read_expense_receipt: [["expenses:read"], "read"],
			record_reimbursement: [["reimbursements:write"], "change"],
			preview_full_reimbursement: [["expenses:read"], "read"],
			record_full_reimbursement: [["reimbursements:write"], "change"],
			get_my_debt_breakdown: [["expenses:read"], "read"],
			get_expense_report: [["expenses:read"], "read"],
			get_expense_comparison: [["expenses:read"], "read"],
			get_expense_trends: [["expenses:read"], "read"],
			get_my_spending_report: [["expenses:read"], "read"],
			preview_reimbursement: [["reimbursements:preview"], "read"],
			get_settlement_plan: [["settlements:read"], "read"],
			get_monthly_statement: [["statements:read"], "read"],
			get_monthly_budget: [["budgets:read"], "read"],
			list_split_presets: [["expenses:read"], "read"],
			list_expense_drafts: [["drafts:read"], "read"],
			get_expense_draft: [["drafts:read"], "read"],
			create_expense_draft: [["drafts:read", "drafts:write"], "add", "receipt"],
			update_expense_draft: [["drafts:read", "drafts:write"], "change", "receipt"],
			discard_expense_draft: [["drafts:read", "drafts:write"], "change"],
			publish_expense_draft: [["drafts:read", "drafts:write", "expenses:write"], "change"],
		};
		const nonIdempotent = new Set([
			"configure_expense_expectation",
			"update_my_open_share_amount",
			"update_expense",
			"attach_expense_receipt",
			"remove_expense_receipt",
		]);
		expect(tools.map(({ name }) => name)).toEqual(Object.keys(policies));
		for (const tool of tools) {
			const [scopes, effect, field] = policies[tool.name];
			expect(tool.annotations, tool.name).toMatchObject({
				readOnlyHint: effect === "read",
				destructiveHint: effect === "change",
				idempotentHint: !nonIdempotent.has(tool.name),
				openWorldHint: false,
			});
			expect(tool.securitySchemes, tool.name).toEqual([{ type: "oauth2", scopes }]);
			expect(tool._meta?.securitySchemes, tool.name).toEqual(tool.securitySchemes);
			expect(tool._meta?.["openai/fileParams"], tool.name).toEqual(field ? [field] : undefined);
			if (field) {
				const file = tool.inputSchema.properties?.[field];
				expect(file, `${tool.name}.${field}`).toMatchObject({
					type: "object",
					required: ["download_url", "file_id"],
					properties: {
						download_url: { type: "string" },
						file_id: { type: "string" },
						mime_type: { type: "string" },
						file_name: { type: "string" },
					},
				});
				expect(file).not.toHaveProperty("anyOf");
			}
		}
	});

	it("states that payment tools only record, and never asks for restricted identifiers", async () => {
		const tools = await listTools();
		for (const name of [
			"set_my_payment_status",
			"record_reimbursement",
			"record_full_reimbursement",
		])
			expect(tools.find((tool) => tool.name === name)?.description).toContain("No mueve dinero");
		for (const { inputSchema, name } of tools)
			expect(JSON.stringify(Object.keys(inputSchema.properties ?? {})), name).not.toMatch(
				/rut|proof|account|card|password/i,
			);
		expect(JSON.stringify(tools)).not.toContain("merchantRut");
	});

	it.each([
		["defaults email notifications on", undefined, true],
		["allows email notifications to be disabled", false, false],
	])("%s for expense creation", async (_case, sendEmailNotifications, expected) => {
		mocks.createExpenseTool.mockResolvedValue({
			content: [{ text: "Gasto creado correctamente.", type: "text" }],
			structuredContent: { expense: {}, notification: "skipped", replayed: false },
		});
		const args = {
			amountMinor: 10_000,
			expenseDate: "2026-07-12",
			idempotencyKey: crypto.randomUUID(),
			kindId: "kind-other",
			name: "Supermercado",
			paidByParticipantId: "participant_trinidad",
			participantIds: ["participant_alvaro", "participant_camila"],
			...(sendEmailNotifications === undefined ? {} : { sendEmailNotifications }),
		};
		const response = await request({
			id: 3,
			jsonrpc: "2.0",
			method: "tools/call",
			params: { arguments: args, name: "create_expense" },
		});
		expect(response.status).toBe(200);
		expect(mocks.createExpenseTool).toHaveBeenCalledWith(
			expect.objectContaining({
				paidByParticipantId: "participant_trinidad",
				participantIds: ["participant_alvaro", "participant_camila"],
				sendEmailNotifications: expected,
			}),
			actor,
		);
	});
});
