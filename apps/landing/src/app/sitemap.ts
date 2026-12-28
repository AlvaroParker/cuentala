import type { MetadataRoute } from "next";
import { links, publication, site } from "@/config";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
	// Drafts stay out until they are published.
	const pages = publication ? [links.privacy, links.terms, links.support] : [];
	return [{ url: site.url }, ...pages.map((path) => ({ url: new URL(path, site.url).href }))];
}
