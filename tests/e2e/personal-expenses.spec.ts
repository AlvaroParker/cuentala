import { expect, test } from "@playwright/test";
import { saveNewExpense, selectExpenseParticipants, signIn, uniqueName } from "./helpers";

test("filters and settles the signed-in user's pending expense shares", async ({ page }) => {
	const expenseName = uniqueName("Pago personal");
	await signIn(page, "alvaro");
	await page.goto("/expenses/new");
	await page.getByLabel("¿Qué pagaron?").fill(expenseName);
	await page.getByLabel("Monto en pesos").fill("12000");
	await selectExpenseParticipants(page, ["Alvaro", "Camila", "Trinidad"]);
	await page.getByRole("radio", { name: "Camila", exact: true }).check();
	await saveNewExpense(page);

	await page.goto("/expenses");
	await expect(page.getByRole("button", { name: /^Todos [1-9]\d*$/ })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await page.getByRole("button", { name: /^Debes [1-9]\d*$/ }).click();
	await expect(page).toHaveURL(/pending=mine/);
	await expect(page.getByText("Estado: Mis pagos pendientes", { exact: true })).toBeVisible();
	const expenseCard = page.getByRole("link", { name: new RegExp(expenseName) });
	await expect(expenseCard.getByText("Debes $4.000", { exact: true })).toBeVisible();
	await expect(expenseCard.getByText("$12.000", { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Quitar Estado: Mis pagos pendientes" }).click();
	await expect(page).toHaveURL(/pending=all/);
	await expect(expenseCard.getByText(expenseName, { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Filtros", exact: true }).click();
	await page.getByLabel("Filtrar por estado").selectOption({ label: "Mis pagos pendientes" });
	await expect(page).toHaveURL(/pending=mine/);
	await expenseCard.click();
	if ((page.viewportSize()?.width ?? 0) >= 1024) {
		await expect(expenseCard).toBeFocused();
		await expect(expenseCard).toHaveAttribute("aria-current", "true");
		await expect(page).toHaveURL(/gasto=/);
		await page.getByRole("link", { name: "Ver gasto completo" }).click();
	}

	await page.getByRole("button", { name: "Marcar pagado: Alvaro" }).click();
	await page
		.getByRole("dialog", { name: "Marcar pagado" })
		.getByRole("button", { name: "Marcar pagado", exact: true })
		.click();
	await expect(page.getByText("Reembolsado", { exact: true })).toBeVisible();

	await page.goto("/expenses?pending=mine");
	await expect(page.getByText(expenseName, { exact: true })).not.toBeVisible();

	await page.goto("/");
	await expect(page.getByRole("heading", { name: "Hola, Alvaro." })).toBeVisible();
	await page.getByText("Deudas por persona", { exact: true }).click();
	await expect(page.getByText("Gastado hasta hoy", { exact: true })).toBeVisible();
	await expect(page.getByText("Tu gasto total", { exact: true })).toBeVisible();
	await expect(page.getByRole("heading", { name: "Deudas por persona" })).toBeVisible();
	await expect(page.getByRole("heading", { name: "Últimos gastos" })).toBeVisible();
	const recentExpenseCard = page.getByRole("link", { name: new RegExp(expenseName) });
	await expect(recentExpenseCard.getByText("Al día", { exact: true })).toBeVisible();
});

test("keeps search on one line and filters reachable with enlarged text", async ({ page }) => {
	await signIn(page);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/expenses?pending=all");
	const search = page.getByRole("textbox", { name: "Buscar gastos" });
	const filters = page.getByRole("button", { name: "Filtros", exact: true });
	const chips = page.getByRole("group", { name: "Filtrar gastos" }).getByRole("button");
	await expect(search).toBeEnabled();
	await page.evaluate(() => document.fonts.ready);
	const tops = await chips.evaluateAll((buttons) =>
		buttons.map((b) => b.getBoundingClientRect().top),
	);
	expect(new Set(tops).size).toBe(1);
	const button = (await filters.boundingBox())!;
	expect(button.y + button.height).toBeLessThan(tops[0]);
	await page.evaluate(() => {
		document.documentElement.style.fontSize = "200%";
	});
	const box = (await search.boundingBox())!;
	expect(box.width).toBeGreaterThan(200);
	expect((await filters.boundingBox())!.y).toBeLessThan(box.y + box.height);
	await search.fill("compras de la semana");
	await expect(page).toHaveURL(/q=compras\+de\+la\+semana/);
	await expect(search).toBeFocused();
	expect(await search.boundingBox()).toEqual(box);
	await search.press("Tab");
	await expect(filters).toBeFocused();
	await filters.press("Enter");
	await expect(page.getByLabel("Filtrar por estado")).toBeVisible();
});

test("desktop selection keeps the list, filters and history while narrow rows open the expense", async ({
	page,
	isMobile,
	browser,
}) => {
	test.skip(isMobile, "This test crosses the desktop breakpoint.");
	await signIn(page);
	const { participants } = await (await page.request.get("/api/participants")).json();
	const { kinds } = await (await page.request.get("/api/admin/expense-kinds")).json();
	const prefix = uniqueName("Selección");
	for (const day of ["01", "02"]) {
		const response = await page.request.post("/api/expenses", {
			data: {
				name: `${prefix} ${day}`,
				expenseDate: `2026-11-${day}`,
				amountMinor: 1234,
				kindId: kinds[0].id,
				paidByParticipantId: participants[0].id,
				participantIds: [participants[0].id],
				sendEmailNotifications: false,
			},
		});
		expect(response.ok()).toBe(true);
	}
	await page.setViewportSize({ width: 1024, height: 500 });
	await page.goto(`/expenses?${new URLSearchParams({ q: prefix, pageSize: "2" })}`);
	const first = page.getByRole("link", { name: new RegExp(prefix + " 02") });
	const second = page.getByRole("link", { name: new RegExp(prefix + " 01") });
	const href = await second.getAttribute("href");
	expect(href).toMatch(/^\/expenses\/[^/?]+$/);
	const filters = page.getByRole("button", { name: "Filtros", exact: true });
	await expect(filters).toBeEnabled();
	await expect(first).toHaveAttribute("aria-current", "true");
	await filters.click();
	await expect(filters).toHaveAttribute("aria-expanded", "false");
	await second.focus();
	await second.scrollIntoViewIfNeeded();
	// The page scrolls smoothly to the focused row, so wait until it stops.
	let scroll = -1;
	await expect
		.poll(async () => {
			const previous = scroll;
			scroll = await page.evaluate(() => scrollY);
			return scroll === previous;
		})
		.toBe(true);
	await second.press("Enter");
	await expect(second).toHaveAttribute("aria-current", "true");
	await expect(second).toBeFocused();
	expect(await page.evaluate(() => scrollY)).toBe(scroll);
	await expect(filters).toHaveAttribute("aria-expanded", "false");
	const params = new URL(page.url()).searchParams;
	expect(params.get("gasto")).toBe(href!.split("/").pop());
	expect(params.get("q")).toBe(prefix);
	expect(params.get("pageSize")).toBe("2");
	const preview = page.getByRole("complementary", { name: "Detalle del gasto" });
	await expect(preview.getByRole("link", { name: "Ver gasto completo" })).toHaveAttribute(
		"href",
		href!,
	);
	await page.evaluate(() => {
		document.documentElement.style.fontSize = "200%";
	});
	await preview.evaluate((panel) => panel.scrollIntoView({ block: "center", behavior: "instant" }));
	await preview.focus();
	await expect(preview).toBeFocused();
	await page.keyboard.press("End");
	await expect.poll(() => preview.evaluate((panel) => panel.scrollTop)).toBeGreaterThan(0);
	await expect(preview.getByRole("link", { name: "Ver gasto completo" })).toBeInViewport({
		ratio: 1,
	});
	await page.goBack();
	await expect(first).toHaveAttribute("aria-current", "true");
	await expect.poll(() => preview.evaluate((panel) => panel.scrollTop)).toBe(0);
	await page.goForward();
	await page.reload();
	await expect(second).toHaveAttribute("aria-current", "true");
	await expect(preview.getByRole("heading", { name: prefix + " 01" })).toBeVisible();
	await page.setViewportSize({ width: 1023, height: 700 });
	await expect(preview).toBeHidden();
	await second.click();
	await expect(page).toHaveURL(href!);
	const noScript = await browser.newContext({
		javaScriptEnabled: false,
		storageState: await page.context().storageState(),
	});
	try {
		const reader = await noScript.newPage();
		await reader.goto(`/expenses?q=${encodeURIComponent(prefix)}`);
		await reader.getByRole("link", { name: new RegExp(prefix + " 01") }).click();
		await expect(reader).toHaveURL(href!);
		await expect(reader.getByRole("heading", { name: prefix + " 01" })).toBeVisible();
	} finally {
		await noScript.close();
	}
});
