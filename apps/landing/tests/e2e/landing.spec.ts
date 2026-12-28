import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";

function shares(page: Page) {
	return page.getByRole("list", { name: "Cuánto le toca a cada persona" });
}

/** Links to a part of this same page that does not exist. */
function brokenAnchors(page: Page) {
	return page.locator('a[href*="#"]').evaluateAll((links) =>
		(links as HTMLAnchorElement[])
			.filter(({ origin, pathname }) => origin + pathname === location.origin + location.pathname)
			.filter(({ hash }) => !document.getElementById(hash.slice(1)))
			.map(({ href }) => href),
	);
}

test("splits the receipt again when the people change", async ({ page }) => {
	await page.goto("/");
	await expect(shares(page).getByRole("listitem")).toHaveText([
		/Cami\s*\$11\.565/,
		/Nico\s*\$11\.316/,
		/Vale\s*\$14\.309/,
	]);

	const avocado = page.getByRole("group", { name: "Quién comparte Palta hass" });
	await avocado.getByRole("button", { name: "Vale" }).click();
	await expect(shares(page).getByRole("listitem").first()).toHaveText(/Cami\s*\$14\.559/);
	// The last person stays, because someone has to pay for it.
	await avocado.getByRole("button", { name: "Cami" }).click({ force: true });
	await expect(avocado.getByRole("button", { name: "Cami" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);

	await page.getByRole("button", { name: "Una persona más" }).click();
	await page.getByRole("button", { name: "Una persona más" }).click();
	await expect(shares(page).getByRole("listitem")).toHaveCount(5);
	await expect(page.getByRole("button", { name: "Una persona más" })).toHaveAttribute(
		"aria-disabled",
		"true",
	);

	await page.getByRole("button", { name: "Arriendo" }).click();
	await expect(shares(page).getByRole("listitem").last()).toHaveText(/Javi\s*\$138\.000/);
	await expect(page.getByText("A Nico le tienen que devolver")).toContainText("$552.000");
});

test("keeps the demo controls in place and in focus", async ({ page }) => {
	await page.goto("/");
	const position = (control: Locator) =>
		control.evaluate((button) => {
			const { left, top } = button.getBoundingClientRect();
			const section = button.closest("section")!.getBoundingClientRect();
			return { left: left - section.left, top: top - section.top };
		});
	const more = page.getByRole("button", { name: "Una persona más" });
	const toggle = page
		.getByRole("group", { name: "Quién comparte Cerveza" })
		.getByRole("button", { name: "Nico" });

	// Every split below changes who pays the least, and with it how the bar shows its labels.
	const before = await position(toggle);
	await toggle.click();
	expect(await position(toggle)).toEqual(before);

	const start = await position(more);
	await page.getByRole("button", { name: "Luz" }).click();
	await more.focus();
	await page.keyboard.press("Enter");
	await page.keyboard.press("Enter");
	await expect(more).toHaveAttribute("aria-disabled", "true");
	await expect(more).toBeFocused();
	expect(await position(more)).toEqual(start);
});

test("keeps every initial in place when the prices change", async ({ page }) => {
	await page.goto("/");
	const more = page.getByRole("button", { name: "Una persona más" });
	await more.click();
	await more.click();
	const toggles = page.getByRole("group", { name: /^Quién comparte/ }).getByRole("button");
	const positions = () =>
		toggles.evaluateAll((buttons) =>
			buttons.map((button) => {
				const { x, y } = button.getBoundingClientRect();
				const section = button.closest("section")!.getBoundingClientRect();
				return [Math.round(x - section.x), Math.round(y - section.y)];
			}),
		);
	for (const width of [320, 375, 390, 431, 768, 1024, 1280]) {
		await page.setViewportSize({ width, height: 800 });
		const before = await positions();
		// Going through every initial covers exact prices, rounded prices and a single payer.
		for (let index = 0; index < (await toggles.count()); index++) {
			await toggles.nth(index).evaluate((button: HTMLButtonElement) => button.click());
			expect(await positions(), `initial ${index} at ${width}px`).toEqual(before);
		}
	}
});

test("shows whole amounts at every width", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("button", { name: "Arriendo" }).click();
	for (const people of [3, 4, 5]) {
		for (const width of [320, 390, 768, 845, 1280]) {
			await page.setViewportSize({ width, height: 800 });
			const clipped = await shares(page)
				.locator("strong")
				.evaluateAll((amounts) => amounts.filter((a) => a.scrollWidth > a.clientWidth).length);
			expect(clipped, `${people} people at ${width}px`).toBe(0);
		}
		if (people < 5) await page.getByRole("button", { name: "Una persona más" }).click();
	}
});

test("shows the app in the phone on desktop and excerpts on mobile", async ({ page, isMobile }) => {
	await page.goto("/");
	const phone = page.getByRole("region", { name: "Teléfono con la app de ejemplo" });
	if (isMobile) {
		await expect(phone).toBeHidden();
		await expect(
			page.getByText("Le debes a Nico", { exact: true }).filter({ visible: true }),
		).toBeVisible();
		return;
	}
	await page.getByRole("button", { name: /Que no se pase ninguna cuenta/ }).click();
	// A double click pays this bill and leaves the next one alone.
	await phone.getByRole("button", { name: "Marcar pagada" }).dblclick();
	await expect(phone.getByText("$84.000 por pagar")).toBeVisible();
	await expect(phone.getByRole("button", { name: "Agregar boleta" })).toBeVisible();
	await page.getByRole("button", { name: /Cómo va a cerrar el mes/ }).click();
	await expect(phone.getByText("$944.700")).toBeVisible();
	await phone.getByRole("button", { name: "Cerrar y volver al resumen" }).click();
	await expect(phone.getByRole("heading", { name: "Hola, Cami." })).toBeFocused();
});

test("has working links and no public registration", async ({ page, request }) => {
	await page.goto("/");
	for (const link of await page.getByRole("link", { name: "Ingresar" }).all())
		await expect(link).toHaveAttribute("href", "https://app.example.com/login");
	await expect(page.getByRole("link", { name: "Crear una cuenta" })).toHaveCount(0);
	expect(await brokenAnchors(page)).toEqual([]);

	const card = await page.locator('meta[property="og:image"]').getAttribute("content");
	const image = await request.get(new URL(card ?? "").pathname);
	expect(image.headers()["content-type"]).toBe("image/png");
	expect((await request.get("/no-existe")).status()).toBe(404);
});

test("is accessible and fits narrow screens", async ({ page, isMobile }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	if (isMobile) await page.setViewportSize({ width: 320, height: 700 });
	await page.goto("/");
	expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
	).toBeLessThanOrEqual(0);

	const opener = page.getByRole("button", { name: "¿Qué asistentes puedo usar?" });
	await opener.click();
	const dialog = page.getByRole("dialog", { name: "Asistentes de IA" });
	await expect(dialog.getByRole("link", { name: /ChatGPT/ })).toBeVisible();
	expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
	await expect(opener).toBeFocused();
});

test("explains privacy, terms and support, as drafts until someone answers for them", async ({
	page,
	request,
	isMobile,
}) => {
	if (isMobile) await page.setViewportSize({ width: 320, height: 700 });
	for (const [name, title, notice] of [
		["Privacidad", "Política de privacidad", "Esto es un borrador."],
		["Términos", "Términos de uso", "Esto es un borrador."],
		["Soporte", "Soporte", "Todavía no hay un correo de soporte."],
	]) {
		await page.goto("/");
		await page.getByRole("navigation", { name: "Información" }).getByRole("link", { name }).click();
		await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
		await expect(page.getByRole("note")).toContainText(notice);
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
		expect(await brokenAnchors(page)).toEqual([]);
		expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
		expect(
			await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
		).toBeLessThanOrEqual(0);
	}
	expect(await (await request.get("/sitemap.xml")).text()).not.toContain("privacidad");
});
