import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	// AGENTS.md at the root covers every project, so `next dev` must not add its own here.
	agentRules: false,
	allowedDevOrigins: ["127.0.0.1", "100.68.255.109"],
	images: { unoptimized: true },
	output: "export",
	transpilePackages: ["@cuentala/brand", "@cuentala/ui"],
};

export default nextConfig;
