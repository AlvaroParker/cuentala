export const AUTHORIZATION_CODE_TTL_SECONDS = 5 * 60;
export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
export const REFRESH_TOKEN_TTL_SECONDS = 90 * 24 * 60 * 60;
export const LAST_USE_WRITE_INTERVAL_SECONDS = 60 * 60;
export const OAUTH_CREDENTIAL_BYTES = 32;
export const OAUTH_GRANT_TYPES = ["authorization_code", "refresh_token"] as const;
export const TOKEN_ENDPOINT_AUTH_METHODS = ["none", "client_secret_post"] as const;

export const OAUTH_BLOCK_SECONDS = 15 * 60;
export const OAUTH_RATE_LIMIT = {
	blockMs: OAUTH_BLOCK_SECONDS * 1_000,
	windowMs: 60 * 60_000,
};

/** Every scope that existed before drafts reached MCP. */
export const ORIGINAL_OAUTH_SCOPES = [
	"expenses:read",
	"expenses:write",
	"reimbursements:write",
	"offline_access",
] as const;

/** Drafts can be private, so no earlier permission covers them. */
export const DRAFT_READ_SCOPES = ["drafts:read"] as const;
/** Every change answers with the draft, so writing also requires permission to read it. */
export const DRAFT_WRITE_SCOPES = [...DRAFT_READ_SCOPES, "drafts:write"] as const;
/** Publishing records an expense. */
export const DRAFT_PUBLISH_SCOPES = [...DRAFT_WRITE_SCOPES, "expenses:write"] as const;

// Frozen, so that registering without a scope list keeps its meaning. Every later permission
// requires explicit registration and consent.
export const DEFAULT_CLIENT_SCOPES = [...ORIGINAL_OAUTH_SCOPES, ...DRAFT_WRITE_SCOPES] as const;

export const OAUTH_SCOPES = [
	...DEFAULT_CLIENT_SCOPES,
	"bills:read",
	"bills:observe",
	"reimbursements:preview",
	"settlements:read",
	"statements:read",
	"budgets:read",
] as const;

export const DEFAULT_OAUTH_SCOPE = "expenses:read" satisfies (typeof OAUTH_SCOPES)[number];
export const PKCE_S256_CHALLENGE = /^[A-Za-z0-9_-]{43}$/;
