import type { MetadataRoute } from "next";
import { site } from "@/config";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
	return {
		rules: { allow: "/", userAgent: "*" },
		sitemap: new URL("/sitemap.xml", site.url).href,
	};
}
