import { getBindings } from "@/lib/db/bindings";
import type { PublicPages } from "@/lib/util/public-pages";
import { OAUTH_GRANT_TYPES, OAUTH_SCOPES, TOKEN_ENDPOINT_AUTH_METHODS } from "./constants";
import { normalizeApplicationOrigin } from "./validation";

export function getOAuthOrigin(request?: Request): string {
	const configured = normalizeApplicationOrigin(getBindings().APP_BASE_URL);
	if (configured) return configured;
	if (request) {
		const requestOrigin = normalizeApplicationOrigin(new URL(request.url).origin);
		if (requestOrigin) return requestOrigin;
	}
	throw new Error("APP_BASE_URL must be configured as an HTTPS origin.");
}

export function createProtectedResourceMetadata(origin: string, pages: PublicPages | null) {
	return {
		authorization_servers: [origin],
		bearer_methods_supported: ["header"],
		resource: origin,
		...(pages && {
			resource_documentation: pages.support,
			resource_policy_uri: pages.privacy,
			resource_tos_uri: pages.terms,
		}),
		scopes_supported: [...OAUTH_SCOPES],
	};
}

export function createAuthorizationServerMetadata(origin: string, pages: PublicPages | null) {
	return {
		authorization_endpoint: `${origin}/oauth/authorize`,
		authorization_response_iss_parameter_supported: true,
		code_challenge_methods_supported: ["S256"],
		grant_types_supported: [...OAUTH_GRANT_TYPES],
		issuer: origin,
		...(pages && {
			op_policy_uri: pages.privacy,
			op_tos_uri: pages.terms,
			service_documentation: pages.support,
		}),
		registration_endpoint: `${origin}/oauth/register`,
		response_types_supported: ["code"],
		revocation_endpoint: `${origin}/oauth/revoke`,
		scopes_supported: [...OAUTH_SCOPES],
		token_endpoint: `${origin}/oauth/token`,
		token_endpoint_auth_methods_supported: [...TOKEN_ENDPOINT_AUTH_METHODS],
	};
}
