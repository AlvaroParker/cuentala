import { expect, test } from "@playwright/test";
import { PNG_BYTES } from "../fixtures/files";
import {
	pressHistoryButton,
	saveNewExpense,
	selectExpenseParticipants,
	signIn,
	uniqueName,
} from "./helpers";

for (const early of ["", "6900", "690000"]) {
	test(`saves the typed amount with ${early.length} digits entered before hydration`, async ({
		page,
	}) => {
		await signIn(page);
		const scripts = Promise.withResolvers<void>();
		await page.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => {
			await scripts.promise;
			await route.continue();
		});
		const amount = page.getByLabel("Monto en pesos");
		try {
			await page.goto("/expenses/new", { waitUntil: "commit" });
			await expect(amount).toBeFocused();
			if (early) await page.keyboard.type(early);
		} finally {
			scripts.resolve();
		}
		await expect(page.getByRole("button", { name: "Guardar gasto" })).toBeEnabled();
		await expect(amount).toBeFocused();
		await page.keyboard.type("690000".slice(early.length));
		await expect(amount).toHaveValue("690.000");
		await page.getByLabel("¿Qué pagaron?").fill(uniqueName("Arriendo"));
		await saveNewExpense(page);
		const saved = await page.request.get(`/api${new URL(page.url()).pathname}`);
		expect(await saved.json()).toMatchObject({ amountMinor: 690000 });
	});
}

test("guards ordinary edits and a chosen file until the opening values are restored", async ({
	page,
}) => {
	await signIn(page);
	await page.goto("/expenses");
	await page.locator('a[href="/expenses/new"]:visible').first().click();
	const name = page.getByLabel("¿Qué pagaron?");
	await name.fill("Arriendo");
	const back = page.waitForEvent("dialog").then((dialog) => dialog.dismiss());
	await pressHistoryButton(page, -1);
	await back;
	await expect(name).toHaveValue("Arriendo");
	await name.clear();
	const camila = page.getByRole("checkbox", { name: "Camila", exact: true });
	await camila.uncheck();
	await camila.check();
	const file = page.getByLabel("Boleta (opcional)");
	await file.setInputFiles({
		name: "boleta.png",
		mimeType: "image/png",
		buffer: Buffer.from(PNG_BYTES),
	});
	const leave = page.getByRole("button", { name: "Volver", exact: true });
	const question = page.waitForEvent("dialog").then((dialog) => dialog.dismiss());
	await leave.click();
	await question;
	await expect(page.getByText("Archivo seleccionado: boleta.png")).toBeVisible();
	await page.getByRole("button", { name: "Quitar archivo seleccionado" }).click();
	await leave.click();
	await expect(page).toHaveURL("/expenses");
});

test("creates an exact expense and shows it in detail and history", async ({ page }) => {
	await signIn(page);
	const name = uniqueName("Supermercado");
	await page.locator('a[href="/expenses/new"]:visible').first().click();
	await page.getByLabel("¿Qué pagaron?").fill(name);
	await page.getByLabel("Monto en pesos").fill("10000");
	await selectExpenseParticipants(page, ["Alvaro", "Camila"]);
	await expect(page.getByRole("radio", { name: "Alvaro", exact: true })).toBeChecked();
	await page.getByText("Más opciones", { exact: true }).click();
	const notificationSwitch = page.getByRole("switch", {
		name: "Enviar notificaciones por correo",
	});
	await expect(notificationSwitch).toBeChecked();
	await notificationSwitch.uncheck();
	const participantGroup = page.getByRole("group", { name: "¿Entre quiénes se divide?" });
	const paidGroup = page.getByRole("group", { name: "¿Alguien ya pagó su parte?" });
	await paidGroup.getByRole("checkbox", { name: /Camila/ }).check();
	await participantGroup.getByRole("checkbox", { name: "Camila", exact: true }).uncheck();
	await expect(paidGroup.getByRole("checkbox", { name: /Camila/ })).toHaveCount(0);
	await participantGroup.getByRole("checkbox", { name: "Camila", exact: true }).check();
	await expect(paidGroup.getByRole("checkbox", { name: /Camila/ })).not.toBeChecked();
	await page.getByRole("radio", { name: "Camila", exact: true }).check();
	await expect(paidGroup.getByRole("checkbox", { name: /Alvaro/ })).not.toBeChecked();
	await page.getByRole("radio", { name: "Alvaro", exact: true }).check();
	await expect(paidGroup.getByRole("checkbox", { name: /Camila/ })).not.toBeChecked();
	await paidGroup.getByRole("checkbox", { name: /Camila/ }).check();
	const createRequest = page.waitForRequest(
		(request) => request.url().endsWith("/api/expenses") && request.method() === "POST",
	);
	await saveNewExpense(page);
	expect((await createRequest).postDataJSON()).toMatchObject({ sendEmailNotifications: false });
	await expect(page).toHaveURL(/\/expenses\/[0-9a-f-]+$/);
	await expect(page.getByRole("heading", { name })).toBeVisible();
	await expect(
		page
			.getByRole("region", { name: "División y reembolsos" })
			.getByRole("list", { name: "", exact: true })
			.getByText("$5.000", { exact: true }),
	).toHaveCount(2);
	await expect(page.getByText("Reembolsado", { exact: true })).toBeVisible();
	await expect(page.getByText("Sin comprobante de pago", { exact: true })).toBeVisible();
	await page.goto("/expenses?pending=all");
	await expect(page.getByRole("link", { name: new RegExp(name) })).toBeVisible();
});

test("shows field validation without navigating", async ({ page }) => {
	await signIn(page);
	await page.goto("/expenses/new");
	await page.getByLabel("¿Qué pagaron?").fill(" ");
	await page.getByLabel("Monto en pesos").fill("0");
	await page.getByRole("button", { name: "Guardar gasto" }).click();
	await expect(page).toHaveURL(/\/expenses\/new/);
	const amount = page.getByLabel("Monto en pesos");
	await expect(amount).toBeFocused();
	await expect(amount).toHaveAccessibleDescription("Escribe cuánto costó.");
	await expect(page.getByLabel("¿Qué pagaron?")).toHaveAccessibleDescription(
		"Ponle un nombre para reconocerlo después.",
	);
	await amount.pressSequentially("23400");
	await expect(amount).toHaveValue("23.400");
	await expect(amount).toBeFocused();
});
