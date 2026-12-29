import { defineConfig } from "vitest/config";
import unit from "./vitest.config";

export default defineConfig({
	resolve: unit.resolve,
	test: {
		fileParallelism: false,
		globalSetup: "./tests/fixtures/miniflare.ts",
		include: ["tests/integration/**/*.test.ts"],
		setupFiles: unit.test?.setupFiles,
	},
});
