import { defineConfig, devices } from "@playwright/test";

const port = Number.parseInt(process.env.E2E_PORT ?? "3100", 10);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
	fullyParallel: true,
	projects: [
		{ name: "desktop", use: { ...devices["Desktop Chrome"] } },
		{ name: "mobile", use: { ...devices["Pixel 7"] } },
	],
	testDir: "./tests/e2e",
	use: { baseURL, trace: "retain-on-failure" },
	webServer: {
		// Serve the exported files the way Cloudflare does, with `_headers` and the 404 page.
		command: `wrangler dev --ip 127.0.0.1 --port ${port}`,
		reuseExistingServer: false,
		url: baseURL,
	},
});
