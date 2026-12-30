import { createHash, randomUUID } from "node:crypto";
import { type Browser, type BrowserContext, expect, type Page } from "@playwright/test";

export async function signIn(page: Page, username = "alvaro", passwordOverride?: string) {
	const password = passwordOverride ?? process.env.E2E_PASSWORD;
	if (!password) throw new Error("E2E_PASSWORD was not configured.");
	await page.goto("/login");
	await page.getByLabel("Usuario").fill(username);
	await page.getByLabel("Contraseña").fill(password);
	await page.getByRole("button", { name: "Ingresar" }).click();
	await page.waitForURL("/");
}

/** End the server session before clearing cookies so an in-flight prefetch cannot
 * restore it. Use the API to keep any open draft or stale dialog in the other tab. */
export async function signOut(context: BrowserContext) {
	const { csrfToken } = await (await context.request.get("/api/auth/csrf")).json();
	const response = await context.request.post("/api/auth/signout", {
		form: { csrfToken },
		headers: { "X-Auth-Return-Redirect": "1" },
	});
	expect(response.ok()).toBe(true);
	await context.clearCookies();
}

/** Show the regular dashboard and recent expenses without changing anyone's debt. */
export async function seedDashboardExpense({ browser }: { browser: Browser }) {
	const page = await browser.newPage();
	try {
		await signIn(page);
		const { users } = (await (await page.request.get("/api/admin/users")).json()) as {
			users: Array<{ username: string; participantId: string }>;
		};
		const alvaro = users.find((user) => user.username === "alvaro")!;
		const { kinds } = await (await page.request.get("/api/admin/expense-kinds")).json();
		const purchase = await page.request.post("/api/expenses", {
			data: {
				name: uniqueName("Compra personal"),
				expenseDate: "2026-07-01",
				amountMinor: 1000,
				kindId: kinds[0].id,
				paidByParticipantId: alvaro.participantId,
				participantIds: [alvaro.participantId],
				sendEmailNotifications: false,
			},
		});
		expect(purchase.status()).toBe(201);
	} finally {
		await page.close();
	}
}

/** Joins the household that `admin` runs with a new account, already signed in. */
export async function joinHousehold(browser: Browser, admin: Page, name: string) {
	const password = process.env.E2E_PASSWORD!;
	const displayName = uniqueName(name);
	const username = `salida-${crypto.randomUUID().slice(0, 12)}`;
	const { invitation } = (await (
		await admin.request.post("/api/admin/invitations", { data: { role: "member" } })
	).json()) as { invitation: { token: string } };
	const context = await browser.newContext({
		reducedMotion: "reduce",
		viewport: admin.viewportSize(),
	});
	const page = await context.newPage();
	const registered = await page.request.post("/api/invitations/register", {
		data: {
			displayName,
			email: `${username}@example.com`,
			password,
			passwordConfirmation: password,
			token: invitation.token,
			username,
		},
	});
	expect(registered.ok()).toBe(true);
	await signIn(page, username, password);
	const { participants } = (await (await admin.request.get("/api/participants")).json()) as {
		participants: { id: string; name: string }[];
	};
	return {
		context,
		displayName,
		householdId: (await registered.json()).household.householdId as string,
		page,
		participantId: participants.find((participant) => participant.name === displayName)!.id,
	};
}

export async function leaveHousehold(page: Page) {
	await page.goto("/households");
	await page.getByRole("button", { name: /^Salir de / }).click();
	await page
		.getByRole("dialog", { name: /^¿Salir de / })
		.getByRole("button", { name: "Salir de la casa" })
		.click();
	await page.getByRole("link", { name: /Sin acceso desde el/ }).click();
	await expect(page.getByRole("heading", { level: 1, name: /Tu cuenta en/ })).toBeVisible();
}

/** The browser's own buttons. `page.goBack()` would wait forever for a navigation that is refused. */
export async function pressHistoryButton(page: Page, step: -1 | 1) {
	const browser = await page.context().newCDPSession(page);
	const { currentIndex, entries } = await browser.send("Page.getNavigationHistory");
	await browser.send("Page.navigateToHistoryEntry", { entryId: entries[currentIndex + step].id });
	await browser.detach();
}

export async function selectExpenseParticipants(page: Page, names: string[]): Promise<void> {
	const participantGroup = page.getByRole("group", { name: "¿Entre quiénes se divide?" });
	const participants = participantGroup.getByRole("checkbox");
	// The form can stream in after navigation. all() alone returns an empty list at that point.
	await expect(participants.first()).toBeVisible();
	for (const checkbox of await participants.all()) {
		await checkbox.uncheck();
	}
	for (const name of names) {
		await participantGroup.getByRole("checkbox", { exact: true, name }).check();
	}
}

/**
 * Records the purchase on screen. Every spec shares one household and runs once per viewport, so a
 * similar expense is often there already, and recording another one is deliberate.
 */
async function recordPurchase(page: Page, submit: string, confirm: string): Promise<void> {
	const repeat = page.getByRole("button", { name: confirm });
	// Several flows append "/edit" to this URL. Wait for the single-use notice to be
	// consumed so the suffix becomes part of the path, not the notice parameter.
	const saved = page.waitForURL(
		(url) =>
			/^\/expenses\/(?!new$|drafts)[^/]+$/.test(url.pathname) && !url.searchParams.has("aviso"),
	);
	await page.getByRole("button", { name: submit }).click();
	const similar = await Promise.race([
		saved.then(() => false),
		repeat.waitFor().then(
			() => true,
			() => false,
		),
	]);
	if (similar) await repeat.click();
	await saved;
}

export const saveNewExpense = (page: Page) =>
	recordPurchase(page, "Guardar gasto", "Es otra compra, guardar");

export const publishCurrentDraft = (page: Page) =>
	recordPurchase(page, "Publicar gasto", "Es otra compra, publicar");

/** Household administration is reached through Settings on every viewport. */
export async function expectHouseholdAdmin(page: Page, admin: boolean): Promise<void> {
	await page.goto("/settings");
	await expect(page.getByRole("link", { name: /Personas y accesos/ })).toHaveCount(admin ? 1 : 0);
	await expect(page.getByRole("link", { name: /^Categorías/ })).toHaveCount(admin ? 1 : 0);
}

/** The current household is the button that opens the switcher. */
export function currentHouseholdLink(page: Page, householdName: string) {
	return page
		.getByRole("button", { name: new RegExp(`Casa actual: ${householdName}`) })
		.filter({ visible: true });
}

export function uniqueName(prefix: string): string {
	return `${prefix} ${Date.now()}-${Math.round(Math.random() * 10_000)}`;
}

/** Registers an application, approves exactly these permissions and calls MCP tools with them. */
export async function connectApplication(
	page: Page,
	name: string,
	scope: string,
	reviewConsent: () => Promise<void>,
) {
	const resource = new URL(page.url()).origin;
	const redirect_uri = resource + "/oauth/callback";
	const registration = await page.request.post("/oauth/register", {
		data: { client_name: name, redirect_uris: [redirect_uri], scope },
	});
	expect(registration.status()).toBe(201);
	const { client_id } = await registration.json();
	const code_verifier = randomUUID() + randomUUID();
	await page.goto(
		"/oauth/authorize?" +
			new URLSearchParams({
				client_id,
				redirect_uri,
				resource,
				scope,
				state: "test",
				response_type: "code",
				code_challenge_method: "S256",
				code_challenge: createHash("sha256").update(code_verifier).digest("base64url"),
			}),
	);
	await reviewConsent();
	await page.getByRole("button", { name: "Permitir conexión" }).click();
	await page.waitForURL(/callback\?code=/);
	const response = await page.request.post("/oauth/token", {
		form: {
			grant_type: "authorization_code",
			client_id,
			redirect_uri,
			resource,
			code_verifier,
			code: new URL(page.url()).searchParams.get("code")!,
		},
	});
	const token = await response.json();
	expect(token.scope).toBe(scope);
	const headers = { authorization: "Bearer " + token.access_token };
	return {
		async call(tool: string, args: Record<string, unknown> = {}) {
			const response = await page.request.post("/mcp", {
				headers: { ...headers, accept: "application/json, text/event-stream" },
				data: {
					jsonrpc: "2.0",
					id: 1,
					method: "tools/call",
					params: { name: tool, arguments: args },
				},
			});
			return (await response.json()).result.structuredContent;
		},
		headers,
	};
}

/**
 * Opens a link from an application. `next dev` redirects to localhost, where this session has no
 * cookies, so this follows the redirect on the origin under test.
 */
export async function openOnThisOrigin(page: Page, url: string): Promise<string> {
	const opened = await page.request.get(url, { maxRedirects: 0 });
	const { pathname, search, hash } = new URL(opened.headers().location);
	await page.goto(pathname + search + hash);
	return pathname + search + hash;
}
