import type { HouseholdRole } from "@/lib/const/roles";
import type {
	OAUTH_GRANT_TYPES,
	OAUTH_SCOPES,
	TOKEN_ENDPOINT_AUTH_METHODS,
} from "@/lib/oauth/constants";

export type OAuthScope = (typeof OAUTH_SCOPES)[number];

export interface OAuthClient {
	clientSecretHash: string | null;
	createdAt: string;
	grantTypes: (typeof OAUTH_GRANT_TYPES)[number][];
	id: string;
	lastUsedAt: string | null;
	name: string;
	redirectUris: string[];
	responseTypes: ["code"];
	scopes: OAuthScope[];
	revokedAt: string | null;
	tokenEndpointAuthMethod: (typeof TOKEN_ENDPOINT_AUTH_METHODS)[number];
}

export interface OAuthGrantSummary {
	accessExpiresAt: string | null;
	refreshExpiresAt: string | null;
	status: "active" | "refreshable" | "awaiting_exchange" | "expired";
	refreshReuseDetected: boolean;
	/** Public registration identifier. Names are chosen by the application and can repeat. */
	clientId: string;
	clientName: string;
	createdAt: string;
	householdName: string;
	id: string;
	lastUsedAt: string | null;
	scopes: OAuthScope[];
}

/** A token's account acting through its active membership in the grant's household. */
export interface OAuthAccessTokenPrincipal {
	clientId: string;
	/** Scopes of the consent. `scopes` are this token's, which a refresh may have reduced. */
	consentedScopes: OAuthScope[];
	grantId: string;
	householdId: string;
	householdName: string;
	householdRole: HouseholdRole;
	participantId: string;
	resource: string;
	scopes: OAuthScope[];
	userId: string;
	username: string;
	displayName: string;
}
