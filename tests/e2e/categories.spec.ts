import { expect, test } from "@playwright/test";
import { saveNewExpense, selectExpenseParticipants, signIn, uniqueName } from "./helpers";

test("blocks regular users from category administration", async ({ page }) => {
	await signIn(page, "camila");
	const status = await page.evaluate(async () => (await fetch("/api/admin/expense-kinds")).status);
	expect(status).toBe(403);
	await page.goto("/settings/categories");
	await expect(page).toHaveURL(/\/settings$/);
});

test("lets an admin create and edit an icon category, then use and filter it", async ({ page }) => {
	const initialName = uniqueName("Vacaciones");
	const editedName = uniqueName("Celebraciones");
	const expenseName = uniqueName("Cena familiar");

	await signIn(page, "alvaro");
	await page.goto("/settings/categories");
	await page.getByRole("button", { name: "Nueva categoría" }).click();
	await page.getByLabel("Nombre", { exact: true }).fill(initialName);
	await page.getByLabel("Viajes", { exact: true }).check();
	await expect(page.getByText("Elegido: Viajes")).toBeVisible();
	await page.getByRole("button", { name: "Crear categoría" }).click();
	await expect(page.getByRole("heading", { name: initialName })).toBeVisible();

	await page.getByRole("button", { name: `Editar ${initialName}` }).click();
	const dialog = page.getByRole("dialog", { name: "Editar categoría" });
	await dialog.getByLabel("Nombre", { exact: true }).fill(editedName);
	await dialog.getByLabel("Regalos", { exact: true }).check();
	await dialog.getByRole("button", { name: "Guardar cambios" }).click();
	await expect(dialog).not.toBeVisible();
	await expect(page.getByRole("heading", { name: editedName })).toBeVisible();

	await page.goto("/expenses/new");
	await page.getByLabel("¿Qué pagaron?").fill(expenseName);
	await page.getByLabel("Categoría").selectOption({ label: editedName });
	await page.getByLabel("Monto en pesos").fill("12000");
	// Large households use pickers for the same choices.
	const participants = page.getByRole("group", { name: "¿Entre quiénes se divide?" });
	const picker = participants.getByRole("button");
	if (await picker.isVisible()) {
		await picker.click();
		const dialog = page.getByRole("dialog", { name: "¿Entre quiénes se divide?" });
		for (const box of await dialog.getByRole("checkbox").all()) await box.uncheck();
		for (const name of ["Alvaro", "Camila"])
			await dialog.getByRole("checkbox", { name, exact: true }).check();
		await dialog.getByRole("button", { name: "Listo" }).click();
		await page.getByRole("group", { name: "¿Quién pagó?" }).getByRole("button").click();
		await page.getByRole("radio", { name: "Alvaro", exact: true }).check();
		await page
			.getByRole("dialog", { name: "¿Quién pagó?" })
			.getByRole("button", { name: "Listo" })
			.click();
	} else {
		await selectExpenseParticipants(page, ["Alvaro", "Camila"]);
		await page.getByRole("radio", { name: "Alvaro", exact: true }).check();
	}
	await saveNewExpense(page);
	await expect(page).toHaveURL(/\/expenses\/[0-9a-f-]+$/);
	await expect(page.getByText(editedName, { exact: false })).toBeVisible();

	// The household admin is also a participant, so the list starts on their personal pending view.
	await page.goto("/expenses?pending=all");
	const filters = page.getByRole("button", { name: "Filtros", exact: true });
	if ((await filters.getAttribute("aria-expanded")) === "false") await filters.click();
	await page.getByLabel("Filtrar por categoría").selectOption({ label: editedName });
	await expect(page.getByText(`Categoría: ${editedName}`, { exact: true })).toBeVisible();
	await expect(page.getByRole("link").getByText(expenseName, { exact: true })).toBeVisible();
});
