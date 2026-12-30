import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	// AGENTS.md at the root covers every project, so `next dev` must not add its own here.
	agentRules: false,
	allowedDevOrigins: ["127.0.0.1"],
	transpilePackages: ["@cuentala/brand", "@cuentala/ui"],
};

// Enable calling `getCloudflareContext()` in `next dev`.
// See https://opennext.js.org/cloudflare/bindings#local-access-to-bindings.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
const state = process.env.DEPTO_E2E_SERVER === "1" ? process.env.E2E_STATE_DIR : undefined;
const bindings = initOpenNextCloudflareForDev(
	state
		? {
				configPath: `${state}/wrangler.jsonc`,
				persist: { path: `${state}/v3` },
				remoteBindings: false,
			}
		: undefined,
);

export default async function config() {
	// The prebuilt server can serve /login before Wrangler has finished starting.
	if (state) await bindings;
	return nextConfig;
}
