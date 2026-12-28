import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	// AGENTS.md at the root covers every project, so `next dev` must not add its own here.
	agentRules: false,
	allowedDevOrigins: ["127.0.0.1", "100.68.255.109"],
	transpilePackages: ["@cuentala/brand", "@cuentala/ui"],
};

export default nextConfig;

// Enable calling `getCloudflareContext()` in `next dev`.
// See https://opennext.js.org/cloudflare/bindings#local-access-to-bindings.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev(
	process.env.DEPTO_E2E_SERVER === "1"
		? {
				configPath: ".wrangler/e2e/wrangler.jsonc",
				persist: { path: ".wrangler/e2e/v3" },
				remoteBindings: false,
			}
		: undefined,
);
