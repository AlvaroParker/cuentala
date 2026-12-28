import type { NextConfig } from "next";

// The app shows its own PDF receipts in a frame, so it only refuses to be framed by other sites.
// Do not add form-action: Chrome applies it to redirects and the OAuth consent form would never
// reach the application that asked for access.
const securityHeaders = [
	{ key: "Content-Security-Policy", value: "base-uri 'self'; frame-ancestors 'self'" },
	{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
	{ key: "Strict-Transport-Security", value: "max-age=31536000" },
	{ key: "X-Content-Type-Options", value: "nosniff" },
	{ key: "X-Frame-Options", value: "SAMEORIGIN" },
];

const nextConfig: NextConfig = {
	// AGENTS.md at the root covers every project, so `next dev` must not add its own here.
	agentRules: false,
	allowedDevOrigins: ["127.0.0.1", "100.68.255.109"],
	headers: async () => [{ source: "/:path*", headers: securityHeaders }],
	poweredByHeader: false,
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
