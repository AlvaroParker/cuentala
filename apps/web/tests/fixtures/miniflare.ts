import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Miniflare } from "miniflare";
import { inject } from "vitest";
import type { TestProject } from "vitest/node";
import { TEST_HOUSEHOLD_ID } from "./constants";
import { insertTestHousehold } from "./households";

export interface TestBindings {
	database: D1Database;
	dispose: () => Promise<void>;
	receipts: R2Bucket;
}

/** Passes everything to the real D1 binding except how the next batch is answered. */
export function interceptNextBatch(
	database: D1Database,
	answer: (commit: () => Promise<D1Result[]>) => Promise<D1Result[]>,
): D1Database {
	let intercepted = false;
	return {
		batch: (statements: D1PreparedStatement[]) => {
			if (intercepted) return database.batch(statements);
			intercepted = true;
			return answer(() => database.batch(statements));
		},
		prepare: database.prepare.bind(database),
	} as unknown as D1Database;
}

export async function migrationFiles(): Promise<string[]> {
	const files = await readdir(path.join(process.cwd(), "migrations"));
	return files.filter((file) => file.endsWith(".sql")).sort();
}

export async function applyMigrations(database: D1Database, migrations: string[]): Promise<void> {
	for (const migration of migrations) {
		const sql = await readFile(path.join(process.cwd(), "migrations", migration), "utf8");
		const statements = sql
			.split(migration === "0001_initial.sql" ? ";" : /;\s*\n\s*\n/)
			.map((statement) => statement.trim().replace(/;$/, ""))
			.filter(Boolean)
			.map((statement) => database.prepare(statement));
		await database.batch(statements);
	}
}

async function openBindings(d1Persist?: string): Promise<TestBindings> {
	const miniflare = new Miniflare({
		compatibilityDate: "2026-07-09",
		// The ID selects the database inside each private persistence directory.
		d1Databases: { DB: "test" },
		d1Persist,
		modules: true,
		r2Buckets: { RECEIPTS: crypto.randomUUID() },
		script: "export default { fetch() { return new Response('ok'); } }",
	});
	try {
		return {
			database: await miniflare.getD1Database("DB"),
			dispose: () => miniflare.dispose(),
			receipts: (await miniflare.getR2Bucket("RECEIPTS")) as unknown as R2Bucket,
		};
	} catch (error) {
		await miniflare.dispose();
		throw error;
	}
}

export function createUnmigratedTestBindings(): Promise<TestBindings> {
	return openBindings();
}

async function seedDatabase(database: D1Database) {
	await applyMigrations(database, await migrationFiles());
	await insertTestHousehold(database, TEST_HOUSEHOLD_ID, "Casa de prueba", "");
	await database.batch(
		[
			["participant_alvaro", "Alvaro", "alvaro", 1],
			["participant_camila", "Camila", "camila", 2],
			["participant_trinidad", "Trinidad", "trinidad", 3],
		].map(([id, name, slug, sortOrder]) =>
			database
				.prepare(
					"INSERT INTO participants (id, name, slug, sort_order, active, created_at, updated_at, household_id) VALUES (?, ?, ?, ?, 1, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', ?)",
				)
				.bind(id, name, slug, sortOrder, TEST_HOUSEHOLD_ID),
		),
	);
}

declare module "vitest" {
	interface ProvidedContext {
		d1FixtureRoot: string;
	}
}

/** Vitest global setup runs once per integration invocation, including each CI shard. */
export async function setup(project: TestProject) {
	const root = await mkdtemp(path.join(tmpdir(), "cuentala-d1-"));
	const cleanup = () => rm(root, { recursive: true, force: true });
	try {
		const template = await openBindings(path.join(root, "template"));
		try {
			await seedDatabase(template.database);
		} finally {
			// Close the writer before copying any part of Miniflare's storage.
			await template.dispose();
		}
		project.provide("d1FixtureRoot", root);
		return cleanup;
	} catch (error) {
		await cleanup();
		throw error;
	}
}

export async function createTestBindings(): Promise<TestBindings> {
	const root = inject("d1FixtureRoot");
	const directory = await mkdtemp(path.join(root, "case-"));
	const cleanup = () => rm(directory, { recursive: true, force: true });
	try {
		await cp(path.join(root, "template"), directory, { recursive: true });
		const bindings = await openBindings(directory);
		return {
			...bindings,
			dispose: () => bindings.dispose().finally(cleanup),
		};
	} catch (error) {
		await cleanup();
		throw error;
	}
}
