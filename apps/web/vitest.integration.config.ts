import { statSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vitest/config";
import { BaseSequencer, type TestSpecification } from "vitest/node";
import unit from "./vitest.config";

// Approximate seconds for long suites and the small file that seeds 1,000 expenses.
// For other files, including new ones, estimate one second per 2 KiB of test code.
const durations = new Map([
	["household-creation-cli.test.ts", 37],
	["mcp-workflows.test.ts", 31],
	["expense-review.test.ts", 24],
	["transfer-ledger.test.ts", 24],
	["household-notifications.test.ts", 23],
	["transfer-backfill.test.ts", 23],
	["departures.test.ts", 19],
	["transfers-web.test.ts", 17],
	["financial-export.test.ts", 16],
	["performance.test.ts", 10],
]);

class IntegrationSequencer extends BaseSequencer {
	override async shard(files: TestSpecification[]) {
		const { count, index } = this.ctx.config.shard!;
		const shards = Array.from({ length: count }, () => ({
			seconds: 0,
			files: [] as TestSpecification[],
		}));
		// Every runner must break ties identically, regardless of discovery order or local cache.
		const weighted = files.map((file) => ({
			file,
			seconds: durations.get(path.basename(file.moduleId)) ?? statSync(file.moduleId).size / 2048,
		}));
		weighted.sort(
			(a, b) =>
				b.seconds - a.seconds ||
				(a.file.moduleId < b.file.moduleId ? -1 : a.file.moduleId > b.file.moduleId ? 1 : 0),
		);
		for (const { file, seconds } of weighted) {
			const next = shards.reduce((a, b) => (a.seconds <= b.seconds ? a : b));
			next.files.push(file);
			next.seconds += seconds;
		}
		return shards[index - 1].files;
	}
}

export default defineConfig({
	resolve: unit.resolve,
	test: {
		fileParallelism: false,
		globalSetup: "./tests/fixtures/miniflare.ts",
		include: ["tests/integration/**/*.test.ts"],
		sequence: { sequencer: IntegrationSequencer },
		setupFiles: unit.test?.setupFiles,
	},
});
