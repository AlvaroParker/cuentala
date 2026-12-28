import { NextResponse } from "next/server";
import { createProtectedResourceMetadata, getOAuthOrigin } from "@/lib/oauth/metadata";
import { getPublicPages } from "@/lib/util/public-pages";

export function GET(request: Request) {
	const response = NextResponse.json(
		createProtectedResourceMetadata(getOAuthOrigin(request), getPublicPages()),
	);
	response.headers.set("Cache-Control", "public, max-age=3600");
	return response;
}
