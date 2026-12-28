import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	allowedDevOrigins: ["127.0.0.1", "100.68.255.109"],
	images: { unoptimized: true },
	output: "export",
	transpilePackages: ["@cuentala/brand", "@cuentala/ui"],
};

export default nextConfig;
