import { expect, test } from "@playwright/test";
import { saveNewExpense, signIn, uniqueName } from "./helpers";

test("edits and deletes an expense with explicit confirmation", async ({ page }) => {
	await signIn(page);
	await page.goto("/expenses/new");
	const name = uniqueName("Para corregir");
	await page.getByLabel("¿Qué pagaron?").fill(name);
	await page.getByLabel("Monto en pesos").fill("3000");
	await page.getByRole("radio", { name: "Trinidad", exact: true }).check();
	await page.getByLabel("Boleta (opcional)").setInputFiles({
		buffer: Buffer.from("%PDF-1.4\n% original\n1 0 obj\n<<>>\nendobj\n%%EOF\n"),
		mimeType: "application/pdf",
		name: "original.pdf",
	});
	await saveNewExpense(page);
	await expect(
		page.getByRole("status").filter({ hasText: "Gasto anotado. Ya cuenta en los saldos." }),
	).toBeVisible();
	await expect(page).not.toHaveURL(/aviso=/);
	await page.getByRole("link", { name: "Editar" }).click();
	await page.getByLabel("¿Qué pagaron?").fill(`${name} editado`);
	await page.getByLabel("Boleta (opcional)").setInputFiles({
		buffer: Buffer.from("%PDF-1.4\n% replacement\n1 0 obj\n<<>>\nendobj\n%%EOF\n"),
		mimeType: "application/pdf",
		name: "reemplazo.pdf",
	});
	await page.getByRole("button", { name: "Guardar cambios" }).click();
	const review = page.getByRole("dialog", { name: "Revisa la corrección" });
	await expect(review.getByText("original.pdf")).toBeVisible();
	await review.getByRole("button", { name: "Guardar y reemplazar archivo" }).click();
	await expect(page.getByRole("heading", { name: `${name} editado` })).toBeVisible();
	await expect(page.getByRole("status").filter({ hasText: "Cambios guardados." })).toBeVisible();
	await expect(page).not.toHaveURL(/aviso=/);
	await expect(page.getByRole("link", { name: /ver reemplazo\.pdf/i })).toBeVisible();
	await page.getByRole("link", { name: "Editar" }).click();
	await expect(page.getByRole("heading", { name: "Editar gasto" })).toBeVisible();
	await page.getByRole("button", { name: "Eliminar gasto" }).click();
	await page
		.getByRole("dialog", { name: "¿Eliminar este gasto?" })
		.getByRole("button", { name: "Eliminar gasto" })
		.click();
	await expect(page).toHaveURL(/\/expenses$/);
	const notice = page
		.getByRole("status")
		.filter({ hasText: "Gasto eliminado. Ya no cuenta en los saldos." });
	await expect(notice).toBeVisible();
	await expect(notice.getByRole("link", { name: "Ver eliminados" })).toHaveAttribute(
		"href",
		"/expenses/deleted",
	);
	await expect(page.getByText(`${name} editado`)).toHaveCount(0);
	await page.reload();
	await expect(page.getByRole("heading", { name: "Gastos", exact: true })).toBeVisible();
	await expect(notice).toHaveCount(0);
});
