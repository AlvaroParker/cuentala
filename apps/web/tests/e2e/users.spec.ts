import { type Browser, expect, type Page, test } from "@playwright/test";
import { currentHouseholdLink, expectHouseholdAdmin, signIn, signOut } from "./helpers";
import { expectMinimumTouchTarget } from "./ui-quality";

function suffix(): string {
	return `${Date.now()}-${Math.round(Math.random() * 10_000)}`;
}

function password(): string {
	const value = process.env.E2E_PASSWORD;
	if (!value) throw new Error("E2E_PASSWORD was not configured.");
	return value;
}

/** Admins never choose someone else's password: the new person joins through a link. */
async function inviteAccount(
	page: Page,
	browser: Browser,
	input: { displayName: string; role: "admin" | "member"; username: string },
) {
	await page.getByRole("button", { name: "Invitar personas" }).click();
	await page
		.getByRole("dialog", { name: "Invitar con un enlace" })
		.getByRole("combobox", { name: "Rol", exact: true })
		.selectOption(input.role);
	await page.getByRole("button", { name: "Crear enlace" }).click();
	const link = await page.locator("code").filter({ hasText: "/invitations/" }).innerText();
	const context = await browser.newContext();
	const guest = await context.newPage();
	await guest.goto(link);
	await guest.getByLabel("Tu nombre").fill(input.displayName);
	await guest.getByLabel("Usuario", { exact: true }).fill(input.username);
	await guest.getByLabel("Correo", { exact: true }).fill(`${input.username}@example.com`);
	await guest.getByLabel("Contraseña", { exact: true }).fill(password());
	await guest.getByLabel("Repetir contraseña").fill(password());
	await guest.getByRole("button", { name: "Crear cuenta y unirme" }).click();
	await guest.waitForURL("/");
	await context.close();
	await page.reload();
	await expect(page.getByText(` · @${input.username} · `)).toBeVisible();
}

test("blocks members from household administration", async ({ page }) => {
	await signIn(page, "camila");
	const statuses = await page.evaluate(async () => {
		const json = { "content-type": "application/json" };
		return Promise.all([
			fetch("/api/admin/users").then((response) => response.status),
			fetch("/api/admin/invitations", { body: "{}", headers: json, method: "POST" }).then(
				(response) => response.status,
			),
		]);
	});
	expect(statuses).toEqual([403, 403]);
	await expectHouseholdAdmin(page, false);
	await page.goto("/settings/users");
	await expect(page).toHaveURL(/\/settings$/);
});

test("keeps keyboard focus inside account dialogs and restores the trigger", async ({ page }) => {
	await signIn(page, "alvaro");
	await page.goto("/settings/users");
	const trigger = page.getByRole("button", { name: "Cambiar rol de Camila" });

	await trigger.click();
	const dialog = page.getByRole("dialog", { name: "Rol de Camila" });
	await expect(dialog.getByRole("button", { name: "Cerrar" })).toBeFocused();
	await page.keyboard.press("Shift+Tab");
	expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
	await page.keyboard.press("Escape");

	await expect(dialog).not.toBeVisible();
	await expect(trigger).toBeFocused();
});

test("lets admins add, edit, and remove member bank details", async ({ browser, page }) => {
	const id = suffix();
	const displayName = `Cuenta bancaria ${id}`;

	await signIn(page, "alvaro");
	await page.goto("/settings/users");
	await inviteAccount(page, browser, { displayName, role: "member", username: `bank-${id}` });
	const userCard = page
		.getByRole("listitem")
		.filter({ has: page.getByRole("heading", { exact: true, name: displayName }) });
	await userCard
		.getByRole("button", { name: `Administrar datos bancarios de ${displayName}` })
		.click();

	let dialog = page.getByRole("dialog", { name: "Datos bancarios" });
	await dialog.getByLabel("RUT").fill("189726317");
	await dialog.getByLabel("Tipo de cuenta").selectOption("Cuenta Vista");
	await dialog.getByLabel("Número de cuenta").fill("001234");
	await dialog.getByLabel("Banco").fill("Banco inicial");
	await dialog.getByRole("button", { name: "Guardar datos bancarios" }).click();
	await expect(page.getByRole("status").first()).toContainText(
		`Datos bancarios de ${displayName} actualizados`,
	);
	await expect(userCard.getByText("Banco inicial · Cuenta Vista", { exact: true })).toBeVisible();

	await userCard
		.getByRole("button", { name: `Administrar datos bancarios de ${displayName}` })
		.click();
	dialog = page.getByRole("dialog", { name: "Datos bancarios" });
	await expect(dialog.getByLabel("RUT")).toHaveValue("18.972.631-7");
	await dialog.getByLabel("Tipo de cuenta").selectOption("Cuenta Corriente");
	await dialog.getByLabel("Banco").fill("Banco actualizado");
	await dialog.getByRole("button", { name: "Guardar datos bancarios" }).click();
	await expect(
		userCard.getByText("Banco actualizado · Cuenta Corriente", { exact: true }),
	).toBeVisible();

	await userCard
		.getByRole("button", { name: `Administrar datos bancarios de ${displayName}` })
		.click();
	await page.getByRole("button", { name: "Eliminar datos bancarios", exact: true }).click();
	const removal = page.getByRole("dialog", { name: "Eliminar datos bancarios" });
	await removal.getByRole("button", { name: "Eliminar datos bancarios" }).click();
	await expect(userCard.getByText("Sin datos bancarios", { exact: true })).toBeVisible();
});

test("lets admins change roles and remove members, and owners edit their own profile", async ({
	browser,
	page,
}) => {
	const id = suffix();
	const memberUsername = `editable-${id}`;
	const editedDisplayName = `Integrante renovado ${id}`;
	const adminUsername = `segunda-${id}`;

	await signIn(page, "alvaro");
	await page.goto("/settings/users");
	await inviteAccount(page, browser, {
		displayName: `Integrante ${id}`,
		role: "member",
		username: memberUsername,
	});
	await inviteAccount(page, browser, {
		displayName: `Admin ${id}`,
		role: "admin",
		username: adminUsername,
	});

	await page.getByRole("button", { name: `Cambiar rol de Integrante ${id}` }).click();
	const roleDialog = page.getByRole("dialog", { name: `Rol de Integrante ${id}` });
	await roleDialog.getByLabel("Administrador").check();
	await roleDialog.getByRole("button", { name: "Guardar rol" }).click();
	await expect(page.getByRole("status").first()).toHaveText(
		`Integrante ${id} ahora es administrador.`,
	);

	await page.getByRole("button", { name: `Quitar a Admin ${id} de la casa` }).click();
	await page
		.getByRole("dialog", { name: "Quitar de la casa" })
		.getByRole("button", { name: "Quitar acceso" })
		.click();
	const notice = page.getByRole("status").first();
	await expect(notice).toHaveText(`Admin ${id} ya no tiene acceso a esta casa.`);
	await expect(notice).toBeFocused();

	// Without another household, the removed account has no ledger access at all.
	await signOut(page.context());
	await page.goto("/login");
	await page.getByLabel("Usuario").fill(adminUsername);
	await page.getByLabel("Contraseña").fill(password());
	await page.getByRole("button", { name: "Ingresar" }).click();
	await page.waitForURL(/\/households$/);
	await expect(page.getByRole("heading", { name: "Todavía no tienes una casa." })).toBeVisible();

	// Losing the last membership must not remove account controls or grant management.
	await page.goto("/settings");
	await expect(
		page.getByRole("link", { name: /Exportar datos|Avisos por correo|Personas y accesos/ }),
	).toHaveCount(0);
	await page.getByRole("link", { name: /Correo y recuperación/ }).click();
	await expect(page.getByRole("region", { name: "Correo" })).toBeFocused();
	await page.goto("/settings/data");
	await expect(page.getByRole("heading", { level: 1, name: "Asistentes de IA" })).toBeVisible();
	await expect(page.getByRole("region", { name: "Exportar datos" })).toHaveCount(0);

	await signOut(page.context());
	await signIn(page, memberUsername);
	await expectHouseholdAdmin(page, true);
	await page.goto("/settings/account");
	await page.getByLabel("Nombre visible").fill(editedDisplayName);
	await page.getByRole("button", { name: "Guardar datos" }).click();
	await expect(page.getByText("Tus datos fueron actualizados.")).toBeVisible();
	await page.goto("/settings/users");
	await expect(
		page.getByRole("heading", { exact: true, name: `${editedDisplayName} (tú)` }),
	).toBeVisible();

	// A password change signs out every other session but keeps this one.
	const otherContext = await browser.newContext();
	const otherSession = await otherContext.newPage();
	await signIn(otherSession, memberUsername);
	await page.goto("/settings/account");
	await page.getByLabel("Contraseña actual").fill(password());
	await page.getByLabel("Contraseña nueva", { exact: true }).fill(`${password()}-nueva`);
	await page.getByLabel("Repite la nueva").fill(`${password()}-nueva`);
	await page.getByRole("button", { name: "Cambiar contraseña" }).click();
	await expect(page.getByText("Tu contraseña fue actualizada.", { exact: false })).toBeVisible();
	await page.reload();
	await expect(page).toHaveURL(/\/settings\/account$/);
	await otherSession.reload();
	await expect(otherSession).toHaveURL(/\/login/);
	await otherContext.close();
});

test("lets one account work in two households with different roles", async ({ browser, page }) => {
	const id = suffix();
	const ownerUsername = `duena-${id}`;
	const guestUsername = `invitada-${id}`;

	await signIn(page, "alvaro");
	await page.goto("/settings/users");
	await inviteAccount(page, browser, {
		displayName: `Dueña ${id}`,
		role: "member",
		username: ownerUsername,
	});

	// Both accounts belong to this house. The old dialog must not remove the new account.
	const stale = await page.context().newPage();
	// Exercise the server refusal independently of cross-tab account notifications.
	await stale.addInitScript(() => Reflect.deleteProperty(window, "BroadcastChannel"));
	await stale.goto("/households");
	await stale.getByRole("button", { name: "Salir de Casa E2E" }).click();
	await expect(stale.getByRole("dialog")).toContainText("Si nadie más queda");
	await signOut(page.context());
	await signIn(page, ownerUsername);
	await stale.getByRole("dialog").getByRole("button", { name: "Salir de la casa" }).click();
	await expect(stale.getByRole("dialog").getByRole("alert")).toBeVisible();
	await stale.close();
	await expectHouseholdAdmin(page, false);
	await page.goto("/households");
	await page.getByLabel("Nombre de la casa").fill(`Cabaña ${id}`);
	await page.getByRole("button", { name: "Crear casa" }).click();
	await page.waitForURL("/");
	await expect(currentHouseholdLink(page, "Cabaña")).toBeVisible();

	// The only admin of the new household cannot demote themselves.
	const demotion = await page.evaluate(async (username) => {
		const { users } = (await (await fetch("/api/admin/users")).json()) as {
			users: Array<{ id: string; username: string }>;
		};
		const self = users.find((user) => user.username === username);
		if (!self) throw new Error("The household creator is not on the roster.");
		return (
			await fetch(`/api/admin/users/${self.id}/role`, {
				body: JSON.stringify({ role: "member" }),
				headers: { "content-type": "application/json" },
				method: "PUT",
			})
		).status;
	}, ownerUsername);
	expect(demotion).toBe(409);
	await page.goto("/settings");
	await expect(page.getByRole("link", { name: "Personas y accesos 1 persona" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Divisiones guardadas 0 divisiones" })).toBeVisible();
	await page.goto("/households");
	const leave = page.getByRole("button", { name: `Salir de Cabaña ${id}` });
	await expectMinimumTouchTarget(leave, "leave household");
	await leave.click();
	await expect(page.getByRole("dialog")).toContainText("nadie podrá volver a abrirla");
	await expect(page.getByRole("dialog")).not.toContainText("Es tu única casa");
	await page.getByRole("button", { name: "Cancelar" }).click();

	await page.goto("/settings/users");
	await page.getByRole("button", { name: "Invitar personas" }).click();
	await page.getByRole("button", { name: "Crear enlace" }).click();
	const invitationLink = await page
		.locator("code")
		.filter({ hasText: "/invitations/" })
		.innerText();

	const guestContext = await browser.newContext();
	const guest = await guestContext.newPage();
	await guest.goto(invitationLink);
	await expect(guest.getByRole("heading", { name: `Únete a Cabaña ${id}` })).toBeVisible();
	await guest.getByLabel("Tu nombre").fill(`Invitada ${id}`);
	await guest.getByLabel("Usuario", { exact: true }).fill(guestUsername);
	await guest.getByLabel("Correo", { exact: true }).fill(`${guestUsername}@example.com`);
	await guest.getByLabel("Contraseña", { exact: true }).fill(password());
	await guest.getByLabel("Repetir contraseña").fill(password());
	await guest.getByRole("button", { name: "Crear cuenta y unirme" }).click();
	await guest.waitForURL("/");
	await expect(currentHouseholdLink(guest, "Cabaña")).toBeVisible();
	await guestContext.close();

	await page.goto("/households");
	await page
		.getByRole("listitem")
		.filter({ hasText: "Casa E2E" })
		.getByRole("button", { name: "Abrir" })
		.click();
	await page.waitForURL("/");
	await expect(currentHouseholdLink(page, "Casa E2E")).toBeVisible();
	await expectHouseholdAdmin(page, false);

	const otherTab = await page.context().newPage();
	await otherTab.goto("/");
	await expect(currentHouseholdLink(otherTab, "Casa E2E")).toBeVisible();
	const trigger = currentHouseholdLink(page, "Casa E2E");
	const before = await trigger.boundingBox();
	await trigger.press("ArrowDown");
	const menu = page.getByRole("menu", { name: "Tus casas y tu cuenta" });
	await expect(menu.getByRole("menuitemradio").first()).toBeFocused();
	await expect(menu.getByRole("menuitemradio", { name: /Casa E2E Integrante/ })).toHaveAttribute(
		"aria-checked",
		"true",
	);
	await expect(menu.getByRole("menuitem", { name: "Administrar tus casas" })).toHaveAttribute(
		"href",
		"/households",
	);
	await expect(menu.getByRole("menuitem", { name: new RegExp(ownerUsername) })).toHaveAttribute(
		"href",
		"/settings",
	);
	await page.keyboard.press("End");
	await expect(menu.getByRole("menuitem", { name: "Cerrar sesión" })).toBeFocused();
	await page.keyboard.press("ArrowDown");
	await expect(menu.getByRole("menuitemradio").first()).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(menu).toBeHidden();
	await expect(trigger).toBeFocused();
	await trigger.click();
	await expect(menu).toBeVisible();
	expect(await trigger.boundingBox()).toEqual(before);
	await page.mouse.click(3, 3);
	await expect(menu).toBeHidden();
	await trigger.click();
	await menu
		.getByRole("menuitemradio", { name: new RegExp(`Cabaña ${id} Administras la casa`) })
		.click();
	await page.waitForURL("/");
	await expect(currentHouseholdLink(page, "Cabaña")).toBeVisible();
	await expect(currentHouseholdLink(otherTab, "Cabaña")).toBeVisible();
	await otherTab.close();
});
