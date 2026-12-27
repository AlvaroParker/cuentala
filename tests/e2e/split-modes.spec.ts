import { expect, test } from "@playwright/test";
import { saveNewExpense, selectExpenseParticipants, signIn, uniqueName } from "./helpers";

test("keeps the total and editable shares readable as the amounts and text size grow", async ({
	page,
}) => {
	await signIn(page);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/expenses/new");
	await selectExpenseParticipants(page, ["Alvaro", "Camila", "Trinidad"]);
	const total = page.getByLabel("Monto en pesos");
	await total.fill("36000");
	await page.getByLabel("Montos distintos").check();
	const shares = page.getByLabel(/^Monto de /);
	await expect(shares).toHaveCount(3);
	const rows = () =>
		shares.evaluateAll(
			(inputs) => new Set(inputs.map((input) => input.getBoundingClientRect().top)).size,
		);
	await expect.poll(rows).toBe(1);
	await page.setViewportSize({ width: 360, height: 740 });
	await total.fill("690000");
	await page.getByLabel("Monto de Camila").fill("230001");
	await page.keyboard.press("Tab");
	await expect(page.getByLabel("Monto de Camila")).toHaveValue("230.001");
	const clipped = () =>
		total
			.or(shares)
			.evaluateAll((inputs) => inputs.some((input) => input.scrollWidth > input.clientWidth));
	await expect.poll(clipped).toBe(false);
	await page.locator("html").evaluate((root) => (root.style.fontSize = "200%"));
	await expect.poll(clipped).toBe(false);
	const next = page.getByLabel("¿Qué pagaron?");
	const top = () => next.evaluate((input) => input.getBoundingClientRect().top + scrollY);
	const before = await top();
	await total.fill("1234567890");
	await expect(total).toHaveValue("1.234.567.890");
	await expect.poll(clipped).toBe(false);
	expect(await top()).toBeCloseTo(before, 0);
});

test("keeps the split in place and explains the outstanding balance on a phone", async ({
	page,
	isMobile,
}) => {
	test.skip(!isMobile, "Desktop shows the individual debts.");
	await signIn(page);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/expenses/new");
	await selectExpenseParticipants(page, ["Alvaro", "Camila", "Trinidad"]);
	await page.getByLabel("Monto en pesos").fill("36000");
	await page.getByLabel("Montos distintos").check();
	const preview = page.locator("[data-sticky-actions]");
	const bar = preview.getByRole("list", { name: /^Reparto/ });
	const top = () => bar.evaluate((list) => list.getBoundingClientRect().top);
	await expect(preview.getByText("Te deben", { exact: true })).toBeVisible();
	await expect(preview.getByText("$24.000", { exact: true })).toBeVisible();
	const initial = await top();
	await page.getByLabel("Monto de Alvaro").fill("5000");
	await expect(page.getByText("Revisa la división")).toBeVisible();
	await expect(page.getByText("Faltan $7.000 por repartir")).toHaveCount(1);
	await expect(preview.getByText("Faltan $7.000 por repartir")).toBeVisible();
	await expect(bar).toBeVisible();
	expect(await top()).toBe(initial);
	const strip = preview.locator('div[aria-hidden="true"] > span');
	const widths = () =>
		strip.evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect().width));
	const [small, large] = await widths();
	expect(small / large).toBeCloseTo(5 / 12, 2);
	await page.getByLabel("Monto de Alvaro").fill("1");
	expect((await widths())[0]).toBe(3);
	await page.getByLabel("Monto de Alvaro").fill("0");
	await expect(strip).toHaveCount(2);
	await expect(bar.getByRole("listitem")).toHaveCount(3);
	await expect(bar.getByText("$0", { exact: true })).toBeVisible();
	await page.getByLabel("Monto de Alvaro").fill("12000");
	await page.getByRole("radio", { name: "Camila", exact: true }).check();
	await expect(
		preview.getByText("Le debes a Camila", { exact: true }).filter({ visible: true }),
	).toBeVisible();
	expect(await top()).toBe(initial);
	await page.getByRole("checkbox", { name: "Alvaro", exact: true }).uncheck();
	await page.getByLabel("Partes iguales").check();
	await expect(preview.getByText("Le deben a Camila")).toBeVisible();
	await page.setViewportSize({ width: 640, height: 390 });
	await expect(bar).toBeHidden();
	await expect(preview.getByText("Le deben a Camila")).toBeInViewport();
	await expect(page.getByRole("button", { name: "Guardar gasto" })).toBeInViewport();
});

test("creates an expense with exact participant-specific amounts", async ({ page }) => {
	await signIn(page);
	await page.goto("/expenses/new");
	const name = uniqueName("División específica");
	await page.getByLabel("¿Qué pagaron?").fill(name);
	await page.getByLabel("Monto en pesos").fill("10000");
	await selectExpenseParticipants(page, ["Alvaro", "Camila"]);
	await page.getByRole("radio", { name: "Alvaro", exact: true }).check();
	await page.getByLabel("Montos distintos").check();
	await page.getByLabel("Monto de Alvaro").fill("7000");
	await expect(
		page.locator("[data-sticky-actions]").getByText("Excede por $2.000", { exact: true }),
	).toBeVisible();
	await page.getByLabel("Monto de Camila").fill("3.000");
	await expect(page.getByText("Total completo", { exact: true })).toBeVisible();
	await saveNewExpense(page);
	await expect(page.getByRole("heading", { name })).toBeVisible();
	await expect(page.getByText("Montos distintos", { exact: true })).toBeVisible();
	await expect(
		page
			.getByRole("region", { name: "División y reembolsos" })
			.getByRole("list", { name: "", exact: true })
			.getByText("$7.000"),
	).toBeVisible();
	await expect(
		page
			.getByRole("region", { name: "División y reembolsos" })
			.getByRole("list", { name: "", exact: true })
			.getByText("$3.000"),
	).toBeVisible();
});

test("splits a total typed key by key across a change of split mode", async ({ page }) => {
	await signIn(page);
	await page.goto("/expenses/new");
	await selectExpenseParticipants(page, ["Alvaro", "Camila"]);
	await page.getByRole("radio", { name: "Alvaro", exact: true }).check();
	const total = page.getByLabel("Monto en pesos");

	// "30." cannot be read as pesos, and that is where the split mode changes.
	await total.pressSequentially("30.");
	await page.getByLabel("Montos distintos").check();
	await total.press("End");
	await total.pressSequentially("000");
	await expect(total).toHaveValue("30.000");
	await expect(page.getByLabel("Monto de Camila")).toHaveValue("15.000");
	await expect(page.getByLabel("Monto de Alvaro")).toHaveValue("15.000");
	await expect(page.getByText("Total completo", { exact: true })).toBeVisible();
});

test("creates and reopens a custom expense whose payer is outside the share recipients", async ({
	page,
}) => {
	await signIn(page);
	await page.goto("/expenses/new");
	const name = uniqueName("Pagador externo");
	await page.getByLabel("¿Qué pagaron?").fill(name);
	await page.getByLabel("Monto en pesos").fill("10000");
	await selectExpenseParticipants(page, ["Camila", "Trinidad"]);
	const payerSelect = page.getByRole("group", { name: "¿Quién pagó?" });
	const payer = (name: string) => payerSelect.getByRole("radio", { name, exact: true });
	const alvaroId = await payer("Alvaro").getAttribute("value");
	const camilaId = await payer("Camila").getAttribute("value");
	const trinidadId = await payer("Trinidad").getAttribute("value");
	if (!alvaroId || !camilaId || !trinidadId) throw new Error("Missing participant options.");
	await payer("Alvaro").check();
	await page.getByLabel("Montos distintos").check();
	await page.getByLabel("Monto de Camila").fill("7000");
	await page.getByLabel("Monto de Trinidad").fill("3000");

	const createRequest = page.waitForRequest(
		(request) => request.url().endsWith("/api/expenses") && request.method() === "POST",
	);
	await saveNewExpense(page);
	expect((await createRequest).postDataJSON()).toMatchObject({
		paidByParticipantId: alvaroId,
		participantIds: [camilaId, trinidadId],
		shareAllocations: [
			{ participantId: camilaId, shareAmountMinor: 7_000 },
			{ participantId: trinidadId, shareAmountMinor: 3_000 },
		],
		splitMode: "custom",
	});
	await expect(page.getByRole("heading", { name })).toBeVisible();
	await page.getByRole("link", { name: "Editar" }).click();
	await expect(payer("Alvaro")).toBeChecked();
	await expect(payer("Alvaro")).toHaveAttribute("value", alvaroId);
	const recipients = page.getByRole("group", { name: "¿Entre quiénes se divide?" });
	await expect(recipients.getByRole("checkbox", { name: "Alvaro" })).not.toBeChecked();
	await expect(recipients.getByRole("checkbox", { name: "Camila" })).toBeChecked();
	await expect(recipients.getByRole("checkbox", { name: "Trinidad" })).toBeChecked();
});

test("lets an open-share owner adjust their amount while the payer absorbs the remainder", async ({
	browser,
	page,
}) => {
	await signIn(page);
	await page.goto("/expenses/new");
	const name = uniqueName("Cuenta abierta");
	await page.getByLabel("¿Qué pagaron?").fill(name);
	await page.getByLabel("Monto en pesos").fill("10000");
	await selectExpenseParticipants(page, ["Alvaro", "Camila"]);
	await page.getByRole("radio", { name: "Alvaro", exact: true }).check();
	await page.getByLabel("Cuenta abierta").check();
	await page.getByLabel("Monto de Camila").fill("3000");
	await expect(page.getByLabel("Monto de Alvaro")).toHaveValue("7.000");
	await saveNewExpense(page);
	await expect(page.getByRole("heading", { name })).toBeVisible();
	const expenseUrl = page.url();

	const participantContext = await browser.newContext();
	const participantPage = await participantContext.newPage();
	try {
		await signIn(participantPage, "camila");
		await participantPage.goto(expenseUrl);
		await participantPage.getByRole("button", { name: "Cambiar monto: Camila" }).click();
		const dialog = participantPage.getByRole("dialog", { name: "Ajustar monto abierto" });
		await dialog.getByLabel("Monto que pagará").fill("40,00");
		await dialog.getByRole("button", { name: "Guardar monto" }).click();
		await expect(dialog.getByLabel("Monto que pagará")).toBeFocused();
		await expect(dialog.getByText(/sin decimales/)).toBeVisible();
		await dialog.getByLabel("Monto que pagará").fill("4000");
		await dialog.getByRole("button", { name: "Guardar monto" }).click();
		await expect(dialog).not.toBeVisible();
		await expect(
			participantPage
				.getByRole("region", { name: "División y reembolsos" })
				.getByRole("list", { name: "", exact: true })
				.getByText("$6.000"),
		).toBeVisible();
		await expect(
			participantPage
				.getByRole("region", { name: "División y reembolsos" })
				.getByRole("list", { name: "", exact: true })
				.getByText("$4.000"),
		).toBeVisible();
		await expect(
			participantPage.getByRole("button", { name: "Cambiar monto: Camila" }),
		).toBeFocused();
		await participantPage.getByRole("button", { name: "Marcar pagado: Camila" }).click();
		await participantPage
			.getByRole("dialog", { name: "Marcar pagado" })
			.getByRole("button", { name: "Marcar pagado", exact: true })
			.click();
		await expect(participantPage.getByText("Reembolsado", { exact: true })).toBeVisible();
		await expect(
			participantPage.getByRole("button", { name: "Cambiar monto: Camila" }),
		).toHaveCount(0);
	} finally {
		await participantContext.close();
	}
});
