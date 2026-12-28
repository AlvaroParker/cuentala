import { expect, type Page, test } from "@playwright/test";
import {
	joinHousehold,
	pressHistoryButton,
	publishCurrentDraft,
	saveNewExpense,
	selectExpenseParticipants,
	signIn,
	uniqueName,
} from "./helpers";
import {
	expectMinimumTouchTarget,
	expectNoAccessibilityViolations,
	expectNoHorizontalOverflow,
} from "./ui-quality";

test.use({ contextOptions: { reducedMotion: "reduce" } });

const originalImage = {
	buffer: Buffer.from(
		"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
		"base64",
	),
	mimeType: "image/png",
	name: "boleta.png",
};

/** A supermarket receipt: 36 plain products, one with an offer, a charge and a card discount. */
const groceries = [
	...Array.from({ length: 36 }, (_, index) => `Producto ${index + 1}\t1.000`),
	"Café en grano 8.990",
	"Oferta -2.000",
	"Alimento gato 12.000",
	"+ Despacho 2.990",
	"Descuento tarjeta -3.000",
	"Total 54.980",
];

const editor = (page: Page) => page.getByRole("region", { name: "Líneas de la boleta" });

async function checkPage(page: Page, context: string) {
	await expectNoHorizontalOverflow(page, context);
	await expectNoAccessibilityViolations(page, context);
}

async function expectPeople(page: Page, amounts: Record<string, string>) {
	const totals = page.getByRole("list", { name: "Reparto" });
	for (const [name, amount] of Object.entries(amounts))
		await expect(totals.getByRole("listitem").filter({ hasText: name })).toContainText(amount);
}

async function choosePeople(page: Page, names: string[]) {
	const picker = page.getByRole("dialog");
	await expect(picker.getByText("3 personas elegidas")).toBeVisible();
	await expect(picker.getByText("Alvaro (tú)")).toBeVisible();
	for (const name of ["Alvaro", "Camila", "Trinidad"]) {
		const input = picker.getByRole("checkbox", { name });
		await expect(input).toBeChecked();
		if (!names.includes(name)) await input.press("Space");
	}
	await page.keyboard.press("Enter");
	await expect(picker).toHaveCount(0);
}

test("turns a pasted supermarket receipt into exact shares, through a draft", async ({ page }) => {
	const name = uniqueName("Supermercado");
	await signIn(page);
	await page.goto("/expenses/new");
	await page.getByLabel("¿Qué pagaron?").fill(name);
	await page.locator("#receipt").setInputFiles(originalImage);
	await page.getByRole("radio", { name: "Alvaro", exact: true }).check();
	await selectExpenseParticipants(page, ["Alvaro", "Camila", "Trinidad"]);
	await page.getByRole("radio", { name: /Por productos/ }).check();

	// One line cannot be read. The rest goes in and that one stays to be corrected.
	await editor(page).getByRole("button", { name: "Pegar lista" }).click();
	const paste = page.getByRole("textbox", { name: "Una línea por producto" });
	await paste.fill([...groceries, "Pan sin precio"].join("\n"));
	await expect(page.getByText("Falta el precio al final, como 1.290.")).toBeVisible();
	await checkPage(page, "paste preview");
	await page.getByRole("button", { name: "Agregar 39 líneas" }).click();
	await expect(paste).toHaveValue("Pan sin precio");
	await page.getByRole("button", { exact: true, name: "Descartar" }).click();
	await expect(page.getByLabel("Total de la boleta")).toHaveValue("54.980");
	await expect(editor(page).getByText("Cuadra con el total")).toBeVisible();

	// Several lines for two people, and one product for a single person.
	await expect(editor(page).getByRole("checkbox")).toHaveCount(0);
	await editor(page).getByRole("button", { name: "Elegir varios" }).click();
	await editor(page).getByRole("checkbox", { name: "Seleccionar producto 1: Producto 1" }).check();
	await editor(page)
		.getByRole("checkbox", { name: "Seleccionar producto 6: Producto 6" })
		.click({ modifiers: ["Shift"] });
	const assign = editor(page).getByRole("button", { name: /Asignar/ });
	// Leaving with Escape changes nothing and keeps the lines chosen.
	await assign.click();
	await page.getByRole("dialog").getByRole("checkbox", { name: "Trinidad" }).press("Space");
	await page.keyboard.press("Escape");
	await expect(assign).toBeFocused();
	await expect(
		editor(page).getByRole("button", { name: "Personas del producto 6: todos" }),
	).toBeVisible();
	// From a line far from the bar, Enter opens the same choice.
	await editor(page).getByRole("checkbox", { name: "Seleccionar producto 6: Producto 6" }).focus();
	await page.keyboard.press("Enter");
	await choosePeople(page, ["Alvaro", "Camila"]);
	await expect(editor(page).getByRole("checkbox", { name: /producto 6:/ })).toBeFocused();
	const done = editor(page).getByRole("button", { name: "Listo" });
	await expectMinimumTouchTarget(done, "finish selecting receipt lines");
	await done.click();
	await expect(editor(page).getByRole("checkbox")).toHaveCount(0);
	await editor(page).getByRole("button", { name: "Personas del producto 38: todos" }).click();
	await choosePeople(page, ["Trinidad"]);
	await expect(
		editor(page).getByRole("button", { name: "Personas del producto 6: Alvaro, Camila" }),
	).toBeVisible();
	await checkPage(page, "receipt lines");

	// An unfinished line can be kept in a draft, and the review leads back to it.
	await editor(page).getByRole("button", { name: "Agregar producto" }).click();
	await expect(page.getByLabel("Nombre del producto 39")).toBeFocused();
	await page.keyboard.type("Servilletas");
	await page.getByRole("button", { name: "Guardar gasto" }).click();
	await expect(editor(page).getByRole("alert")).toHaveText(
		"Termina las líneas marcadas antes de guardar.",
	);
	await expect(page.getByLabel("Precio del producto 39")).toBeFocused();
	await page.getByRole("button", { name: "Guardar borrador" }).click();
	await page.waitForURL(/\/expenses\/drafts\/[^/]+$/);
	await page.getByRole("link", { name: "«Servilletas»: Falta el precio." }).click();
	await expect(page.getByLabel("Precio del producto 39")).toBeFocused();
	await expect(page.getByLabel("Descuento del producto 37")).toHaveValue("2.000");
	await page.getByRole("button", { name: "Quitar producto 39: Servilletas" }).click();
	// Undo must not displace the paste action on a phone with an original attached.
	await expect(editor(page).getByRole("button", { name: "Deshacer" })).toBeVisible();
	await editor(page).getByRole("button", { name: "Pegar lista" }).click();
	await expect(paste).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(paste).toBeHidden();
	await page.getByRole("button", { name: "Guardar y revisar" }).click();

	await expect(page.getByRole("heading", { name: "Así quedará dividido" })).toBeVisible();
	await publishCurrentDraft(page);
	const detail = page.getByRole("region", { name: "Detalle de la compra" });
	await expect(detail.getByText("38 productos y 1 cargo")).toBeVisible();
	await expect(
		detail
			.getByRole("region", { name: "Total de la compra" })
			.getByText("$54.980", { exact: true }),
	).toBeVisible();
	await expect(detail.getByText(/no coincide con los montos/)).toHaveCount(0);
	await expect(page.getByRole("link", { name: /Ver boleta\.png/ })).toBeVisible();
});

test("edits a recorded receipt without overwriting a newer version", async ({ page }) => {
	await signIn(page);
	await page.locator('a[href="/expenses/new"]:visible').first().click();
	await page.getByLabel("¿Qué pagaron?").fill(uniqueName("Feria"));
	await page.getByRole("radio", { name: "Alvaro", exact: true }).check();
	await page.getByRole("radio", { name: /Por productos/ }).check();
	// Other tests add people to this home, and the amounts below are for three.
	const people = page.getByRole("group", { name: "¿Entre quiénes se divide?" });
	for (const person of await people.getByRole("checkbox").all()) await person.uncheck();
	for (const name of ["Alvaro", "Camila", "Trinidad"])
		await people.getByRole("checkbox", { name }).check();

	// Typed with the keyboard alone: Enter goes from the name to the price and on to a new line.
	await page.getByLabel("Nombre del producto 1").focus();
	for (const text of ["Tomate", "3000", "Palta", "6000"]) {
		await page.keyboard.type(text);
		await page.keyboard.press("Enter");
	}
	// The new expense has no stored draft to return to. Back must ask before dropping the lines.
	const question = page.waitForEvent("dialog").then((dialog) => dialog.dismiss());
	await pressHistoryButton(page, -1);
	await question;
	await expect(page.getByLabel("Nombre del producto 2")).toHaveValue("Palta");
	await expect(page.getByLabel("Total de la boleta")).toHaveValue("9.000");
	await saveNewExpense(page);
	const expenseUrl = page.url();

	await page.goto(`${expenseUrl}/edit`);
	const other = await page.context().newPage();
	await other.goto(`${expenseUrl}/edit`);
	await other.getByText("Más opciones", { exact: true }).click();
	await other.getByLabel("Descripción (opcional)").fill("Puesto 12");
	await other.getByRole("button", { name: "Guardar cambios" }).click();
	await other.waitForURL(expenseUrl);

	await page.getByRole("button", { name: "Personas del producto 2: todos" }).click();
	await choosePeople(page, ["Camila"]);
	await expectPeople(page, { Alvaro: "antes $3.000", Camila: "$7.000" });
	await page.getByRole("button", { name: "Guardar cambios" }).click();
	const review = page.getByRole("dialog", { name: "Revisa la corrección" });
	await expect(review.getByText("El gasto cambió mientras lo revisabas")).toBeVisible();
	await expect(review.getByText("Puesto 12", { exact: true })).toBeVisible();
	await checkPage(page, "stale edit");

	// The other person's description is preserved even if the reviewer goes back to the lines.
	await review.getByRole("button", { name: "Seguir editando" }).click();
	await expectPeople(page, { Alvaro: "antes $3.000", Camila: "$7.000" });
	await page.getByRole("button", { name: "Guardar cambios" }).click();
	await review.getByRole("button", { name: "Guardar cambios" }).click();
	await page.waitForURL(expenseUrl);
	await expect(page.getByText("Solo Camila")).toBeVisible();
	await expect(page.getByText("Puesto 12")).toBeVisible();
});

test("asks before another house replaces unsaved products", async ({ browser, isMobile, page }) => {
	test.skip(isMobile, "The mobile form replaces the house menu with Volver.");
	await signIn(page);
	const guest = await joinHousehold(browser, page, "Con dos casas");
	const home = await guest.page.request.post("/api/households", { data: { name: "Casa del sur" } });
	expect(home.status()).toBe(201);
	await guest.page.goto("/expenses/new");
	await guest.page.getByRole("radio", { name: /Por productos/ }).check();
	const product = guest.page.getByLabel(/^Nombre del producto/).first();
	await product.fill("Palta");

	const menu = guest.page.getByRole("button", { name: /^Casa actual: Casa del sur/ });
	const other = guest.page.getByRole("menuitemradio", { name: /Casa E2E/ });
	guest.page.once("dialog", (dialog) => dialog.dismiss());
	await menu.click();
	await other.click();
	await expect(product).toHaveValue("Palta");
	await expect(menu).toBeVisible();

	guest.page.once("dialog", (dialog) => dialog.accept());
	await other.click();
	await expect(guest.page).toHaveURL("/");
	await expect(guest.page.getByRole("button", { name: /^Casa actual: Casa E2E/ })).toBeVisible();
	await guest.context.close();
});
