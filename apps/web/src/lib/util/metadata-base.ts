import "server-only";

import { connection } from "next/server";
import { getBindings } from "@/lib/db/bindings";
import { normalizeApplicationOrigin } from "@/lib/oauth/validation";

export async function metadataBase() {
	// Worker bindings are available at request time, not during next build.
	await connection();
	const origin = normalizeApplicationOrigin(process.env.APP_BASE_URL ?? getBindings().APP_BASE_URL);
	return origin ? new URL(origin) : undefined;
}
