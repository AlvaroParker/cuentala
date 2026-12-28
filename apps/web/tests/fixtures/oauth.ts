import { POST as exchange } from "@/app/oauth/token/route";
import { createGrantAndAuthorizationCode, createOAuthClient } from "@/lib/db/oauth";
import { createOAuthCredential, sha256Base64Url } from "@/lib/oauth/crypto";
import type { OAuthScope } from "@/lib/types/oauth";

const resource = "https://expenses.example";
const redirectUri = "https://client.example/callback";

/** Issue a real bearer token against the test's D1 bindings, optionally narrowing it on refresh. */
export async function issueTestToken(input: {
	householdId: string;
	userId: string;
	scopes: OAuthScope[];
	consentedScopes?: OAuthScope[];
}) {
	const scopes = input.consentedScopes ?? input.scopes;
	const client = (
		await createOAuthClient({
			clientSecretHash: null,
			grantTypes: scopes.includes("offline_access")
				? ["authorization_code", "refresh_token"]
				: ["authorization_code"],
			name: "Connected Assistant",
			redirectUris: [redirectUri],
			responseTypes: ["code"],
			scopes,
			tokenEndpointAuthMethod: "none",
		})
	).unwrap();
	const code = createOAuthCredential();
	const verifier = createOAuthCredential();
	const grant = (
		await createGrantAndAuthorizationCode({
			clientId: client.id,
			codeChallenge: await sha256Base64Url(verifier),
			codeHash: await sha256Base64Url(code),
			householdId: input.householdId,
			redirectUri,
			resource,
			scopes,
			userId: input.userId,
		})
	).unwrap();
	if (!grant) throw new Error("Expected an OAuth grant for an active member.");

	async function request(fields: Record<string, string>) {
		const response = await exchange(
			new Request(`${resource}/oauth/token`, {
				method: "POST",
				body: new URLSearchParams({ client_id: client.id, resource, ...fields }),
			}),
		);
		if (!response.ok) throw new Error(`Token exchange failed: ${response.status}`);
		return (await response.json()) as { access_token: string; refresh_token?: string };
	}

	let result = await request({
		code,
		code_verifier: verifier,
		grant_type: "authorization_code",
		redirect_uri: redirectUri,
	});
	if (input.consentedScopes) {
		if (!result.refresh_token) throw new Error("Narrowing scopes requires offline access.");
		result = await request({
			grant_type: "refresh_token",
			refresh_token: result.refresh_token,
			scope: input.scopes.join(" "),
		});
	}
	return { token: result.access_token, clientId: client.id, grantId: grant.grantId };
}
