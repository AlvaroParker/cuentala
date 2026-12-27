import { expect, test } from "@playwright/test";
import { saveNewExpense, selectExpenseParticipants, signIn, uniqueName } from "./helpers";

test("filters and settles the signed-in user's pending expense shares", async ({ page }) => {
	const expenseName = uniqueName("Pago personal");
	await signIn(page, "alvaro");
	await page.goto("/expenses/new");
	await page.getByLabel("Nombre del gasto").fill(expenseName);
	await page.getByLabel("Monto (CLP)").fill("12000");
	await selectExpenseParticipants(page, ["Alvaro", "Camila", "Trinidad"]);
	await page.getByLabel("¿Quién pagó?").selectOption({ label: "Camila" });
	await saveNewExpense(page);

	await page.goto("/expenses");
	await expect(page.getByRole("button", { name: "Todos", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await page.getByRole("button", { name: "Debes", exact: true }).click();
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
	await page.getByRole("button", { name: "Marcar pagado sin comprobante" }).click();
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
