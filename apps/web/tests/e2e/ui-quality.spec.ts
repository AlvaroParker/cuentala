import { expect, test } from "@playwright/test";
import { seedDashboardExpense, signIn } from "./helpers";
import {
	expectMinimumTouchTarget,
	expectNoAccessibilityViolations,
	expectNoHorizontalOverflow,
	expectNoHorizontalOverflowWithin,
	responsiveViewports,
} from "./ui-quality";

test.beforeAll(seedDashboardExpense);

const coreRoutes = [
	"/",
	"/expenses",
	"/expenses/new",
	"/household",
	"/household/information",
	"/settings",
	"/transfers",
	"/transfers/new",
];

test("keeps core routes within every supported viewport", async ({ page }) => {
	await signIn(page);
	for (const viewport of responsiveViewports) {
		await page.setViewportSize(viewport);
		for (const path of coreRoutes) {
			await page.goto(path);
			await expectNoHorizontalOverflow(page, `${path} at ${viewport.label}`);
		}
	}
});

test("reserves only the space occupied by mobile navigation", async ({ page }) => {
	await signIn(page);
	await page.goto("/");

	for (const viewport of [
		{ height: 700, width: 200 },
		{ height: 700, width: 280 },
		{ height: 700, width: 296 },
		{ height: 700, width: 300 },
		{ height: 700, width: 320 },
		{ height: 800, width: 360 },
		{ height: 1024, width: 767 },
	]) {
		await page.setViewportSize(viewport);
		const navigation = page.getByRole("navigation", { name: "Principal" });
		await expect(navigation).toBeVisible();
		const spacing = await navigation.evaluate((element) => {
			const content = element.previousElementSibling;
			if (!(content instanceof HTMLElement)) throw new Error("App content wrapper was not found.");
			return {
				occupiedHeight: window.innerHeight - element.getBoundingClientRect().top,
				paddingBottom: Number.parseFloat(getComputedStyle(content).paddingBottom),
			};
		});

		expect(spacing.paddingBottom).toBeGreaterThanOrEqual(spacing.occupiedHeight - 1);
		expect(spacing.paddingBottom).toBeLessThanOrEqual(spacing.occupiedHeight + 32);
	}
	for (const width of [768, 800, 1023, 1280]) {
		await page.setViewportSize({ height: 900, width });
		await expect(page.locator("[data-mobile-navigation]")).toBeHidden();
		await expect(page.getByRole("navigation", { name: "Principal" }).getByRole("link")).toHaveCount(
			4,
		);
		expect(
			await page
				.locator("html")
				.evaluate((el) => getComputedStyle(el).getPropertyValue("--mobile-navigation-offset")),
		).toBe("");
		await expectNoHorizontalOverflow(page, `Top navigation at ${width}`);
	}
});

test("reflows navigation at a 200% zoom-equivalent width without hiding labels", async ({
	page,
}) => {
	await signIn(page);
	await page.setViewportSize({ height: 700, width: 200 });
	await page.goto("/");
	await expectNoHorizontalOverflow(page, "dashboard at 200% zoom-equivalent width");

	const navigation = page.getByRole("navigation", { name: "Principal" });
	const links = navigation.getByRole("link");
	await expect(links).toHaveCount(5);
	for (const label of ["Resumen", "Gastos", "Agregar", "Casa", "Ajustes"]) {
		const link = navigation.getByRole("link", { name: label, exact: true });
		await expect(link).toBeVisible();
		await expectMinimumTouchTarget(link, `${label} navigation link`);
	}
	const rowPositions = await links.evaluateAll((elements) =>
		Array.from(new Set(elements.map((element) => Math.round(element.getBoundingClientRect().top)))),
	);
	expect(rowPositions).toHaveLength(2);
});

test("keeps the house menu and navigation reachable with 200% text", async ({ page }) => {
	await signIn(page);
	await page.locator("html").evaluate((root) => (root.style.fontSize = "200%"));
	const trigger = page.getByRole("button", { name: /^Casa actual:/ });
	for (const width of [280, 390, 768, 800, 1024]) {
		await page.setViewportSize({ width, height: 844 });
		const navigation = page.getByRole("navigation", { name: "Principal" });
		await expect(navigation).toBeVisible();
		await expectNoHorizontalOverflowWithin(navigation, `Navigation with enlarged text at ${width}`);
		await expectNoHorizontalOverflow(page, `Dashboard with enlarged text at ${width}`);
		await expect
			.poll(() =>
				navigation.evaluate((bar) => {
					if (!bar.hasAttribute("data-mobile-navigation")) return true;
					const reserved = Number.parseFloat(
						getComputedStyle(document.documentElement).scrollPaddingBottom,
					);
					return Math.abs(reserved - bar.getBoundingClientRect().height) <= 1;
				}),
			)
			.toBe(true);
		await trigger.press("ArrowUp");
		const signOut = page.getByRole("menuitem", { name: "Cerrar sesión" });
		await expect(signOut).toBeFocused();
		await expect(signOut).toBeInViewport();
		await page.keyboard.press("Escape");
		await expect(trigger).toBeFocused();
	}
});

test("keeps standalone navigation and filter actions at least 44px tall", async ({ page }) => {
	await page.setViewportSize({ height: 800, width: 360 });
	await signIn(page);

	await page.goto("/expenses/new");
	await expectMinimumTouchTarget(
		page.getByRole("button", { name: "Volver", exact: true }),
		"new-expense back action",
	);

	await page.goto("/");
	await expectMinimumTouchTarget(
		page.getByRole("link", { name: "Ver todos" }),
		"dashboard expenses link",
	);

	await page.goto("/expenses?pending=mine");
	await expectMinimumTouchTarget(
		page.getByRole("button", { name: /Quitar Estado:/ }),
		"active filter removal",
	);
	await expectMinimumTouchTarget(
		page.getByRole("button", { name: "Limpiar todo" }),
		"clear filters action",
	);
});

test("wraps long expense content without horizontal scrolling", async ({ page }) => {
	await page.setViewportSize({ height: 800, width: 360 });
	await signIn(page);
	await page.goto("/expenses/new");
	const name = `Compra-${"ExtraordinariamenteLarga".repeat(5)}`.slice(0, 120);
	await page.getByLabel("¿Qué pagaron?").fill(name);
	await page.getByLabel("Monto en pesos").fill("888888888888888");
	await page.getByRole("radio", { name: "Alvaro", exact: true }).check();
	await page.getByText("Más opciones", { exact: true }).click();
	await page.getByLabel("Descripción (opcional)").fill("DetalleSinEspacios".repeat(30));
	await page.getByRole("button", { name: "Guardar gasto" }).click();
	await expect(page.getByRole("heading", { name })).toBeVisible();
	const expenseUrl = page.url();

	for (const viewport of responsiveViewports) {
		await page.setViewportSize(viewport);
		await page.goto(expenseUrl);
		await expectNoHorizontalOverflow(page, `long expense detail at ${viewport.label}`);
		await expect(page.getByRole("heading", { name })).toBeVisible();
	}

	for (const viewport of responsiveViewports.filter(({ width }) => width <= 390)) {
		await page.setViewportSize(viewport);
		for (const path of ["/", "/expenses"]) {
			await page.goto(path);
			await expectNoHorizontalOverflow(
				page,
				`${path} with long names and aggregate money values at ${viewport.label}`,
			);
		}
	}
});

test("wraps a maximum-length account name on the narrow dashboard", async ({ browser, page }) => {
	await signIn(page, "alvaro");
	const password = process.env.E2E_PASSWORD;
	if (!password) throw new Error("E2E_PASSWORD was not configured.");
	const displayName = "NombreExtraordinariamenteLargo".repeat(3).slice(0, 80);
	const usersResponse = await page.request.get("/api/admin/users");
	expect(usersResponse.ok()).toBe(true);
	const { users } = (await usersResponse.json()) as {
		users: Array<{ displayName: string; email: string | null; id: string; username: string }>;
	};
	const user = users.find(({ username }) => username === "alvaro");
	if (!user?.email) throw new Error("The Alvaro E2E user was not found.");
	const update = await page.request.patch("/api/profile", {
		data: {
			displayName,
			email: user.email,
			username: user.username,
		},
	});
	expect(update.ok()).toBe(true);
	const context = await browser.newContext({
		baseURL: process.env.E2E_BASE_URL,
		viewport: { height: 700, width: 200 },
	});

	try {
		const userPage = await context.newPage();
		await signIn(userPage, user.username, password);
		await expect(userPage.getByRole("heading", { name: `Hola, ${displayName}.` })).toBeVisible();
		await expectNoHorizontalOverflow(userPage, "dashboard with an 80-character account name");
	} finally {
		await context.close();
		const restore = await page.request.patch("/api/profile", {
			data: {
				displayName: user.displayName,
				email: user.email,
				username: user.username,
			},
		});
		expect(restore.ok()).toBe(true);
	}
});

test("bounds long dialogs and keeps their controls reachable on narrow phones", async ({
	page,
}) => {
	await signIn(page, "alvaro");
	for (const { height, width } of [
		{ height: 700, width: 200 },
		{ height: 640, width: 360 },
		{ height: 800, width: 360 },
	]) {
		await page.setViewportSize({ height, width });
		await page.goto("/settings/users");
		await expectNoHorizontalOverflow(page, `/settings/users at ${width}x${height}`);
		await page.getByRole("button", { name: "Administrar datos bancarios de Alvaro" }).click();
		const dialog = page.getByRole("dialog", { name: "Datos bancarios" });
		const sheet = dialog.locator(":scope > div > div");
		await sheet.evaluate(async (element) => {
			await Promise.all(element.getAnimations().map((animation) => animation.finished));
		});
		const sheetBox = await sheet.boundingBox();
		expect(sheetBox).not.toBeNull();
		expect(sheetBox!.y).toBeGreaterThanOrEqual(0);
		expect(sheetBox!.y + sheetBox!.height).toBeLessThanOrEqual(height + 1);
		await expectNoHorizontalOverflowWithin(dialog, `bank dialog at ${width}x${height}`);

		const closeButton = dialog.getByRole("button", { name: "Cerrar" });
		await expect(closeButton).toBeVisible();
		await expectMinimumTouchTarget(closeButton, `dialog close at ${width}x${height}`);
		const saveButton = dialog.getByRole("button", { name: "Guardar datos bancarios" });
		await saveButton.scrollIntoViewIfNeeded();
		await expect(saveButton).toBeVisible();
		await expectMinimumTouchTarget(saveButton, `dialog action at ${width}x${height}`);
		await page.keyboard.press("Escape");
		await expect(dialog).not.toBeVisible();
	}

	await page.setViewportSize({ height: 700, width: 200 });
	await page.goto("/settings/users");
	await page.getByRole("button", { name: "Quitar a Camila de la casa" }).click();
	const deleteDialog = page.getByRole("dialog", { name: "Quitar de la casa" });
	await expectNoHorizontalOverflowWithin(deleteDialog, "remove-member dialog at 200x700");
	await page.keyboard.press("Escape");

	await page.goto("/settings/categories");
	await expectNoHorizontalOverflow(page, "/settings/categories at 200x700");
	await page
		.getByRole("button", { name: /^Editar / })
		.first()
		.click();
	const categoryDialog = page.getByRole("dialog", { name: "Editar categoría" });
	await expectNoHorizontalOverflowWithin(categoryDialog, "edit-category dialog at 200x700");
	await page.keyboard.press("Escape");

	await page.goto("/household");
	await expectNoHorizontalOverflow(page, "/household at 200x700");
	await page.goto("/household/information");
	await page.getByRole("button", { name: "Agregar dato", exact: true }).click();
	const householdEditor = page.getByRole("form", { name: "Agregar dato" });
	await expectNoHorizontalOverflowWithin(householdEditor, "household editor at 200x700");
});

test("has no automated accessibility violations on representative responsive routes", async ({
	page,
}) => {
	await page.setViewportSize({ height: 900, width: 1440 });
	await page.goto("/login");
	await expectNoAccessibilityViolations(page, "/login at 1440x900");

	await signIn(page);
	for (const scenario of [
		{ height: 844, path: "/expenses/new", width: 390 },
		{ height: 900, path: "/", width: 1440 },
	] as const) {
		await page.setViewportSize(scenario);
		await page.goto(scenario.path);
		if (scenario.path === "/expenses/new")
			await expect(page.getByRole("button", { name: "Guardar gasto" })).toBeEnabled();
		await expectNoAccessibilityViolations(
			page,
			`${scenario.path} at ${scenario.width}x${scenario.height}`,
		);
	}
});
