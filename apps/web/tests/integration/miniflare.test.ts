import { expect, it } from "vitest";
import {
	applyMigrations,
	createTestBindings,
	createUnmigratedTestBindings,
	migrationFiles,
} from "../fixtures/miniflare";

it("keeps D1 changes and R2 objects private to each fixture", async ({ onTestFinished }) => {
	const first = await createTestBindings();
	onTestFinished(first.dispose);
	await first.database.prepare("CREATE TABLE only_here (id INTEGER)").run();
	await first.receipts.put("proof", "first");

	const second = await createTestBindings();
	onTestFinished(second.dispose);
	const tables = await second.database
		.prepare("SELECT name FROM sqlite_master WHERE name = 'only_here'")
		.first();
	expect(tables).toBeNull();
	expect(await second.receipts.get("proof")).toBeNull();
	await second.receipts.put("proof", "second");
	expect(await (await first.receipts.get("proof"))?.text()).toBe("first");
});

it("starts with the same schema and triggers as a clean D1 migration", async ({
	onTestFinished,
}) => {
	const empty = await createUnmigratedTestBindings();
	onTestFinished(empty.dispose);
	await applyMigrations(empty.database, await migrationFiles());
	const seeded = await createTestBindings();
	onTestFinished(seeded.dispose);

	const schema = "SELECT type, name, sql FROM sqlite_master ORDER BY type, name";
	expect((await seeded.database.prepare(schema).all()).results).toEqual(
		(await empty.database.prepare(schema).all()).results,
	);
	expect((await seeded.database.prepare("PRAGMA foreign_key_check").all()).results).toEqual([]);
});
