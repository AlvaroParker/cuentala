# OAuth and Discovery Contract

The issuer and resource are the normalized `APP_BASE_URL` origin, for example
`https://gastos.example.com`. Use that exact value for `resource` throughout the flow.
Omit the trailing slash and the `/mcp` path. HTTP is supported only on loopback outside production.

## Discovery

- `GET /.well-known/oauth-protected-resource`
- `GET /.well-known/oauth-protected-resource/mcp`

Returns `resource`, `authorization_servers`, `scopes_supported`, and bearer-token transport methods.

- `GET /.well-known/oauth-authorization-server`

Returns issuer, authorization/token/registration/revocation endpoints, supported scopes, `code` response type, authorization-code and refresh grant types, `S256`, and supported token endpoint authentication methods.

## Dynamic registration

`bills:read`, `bills:observe`, `reimbursements:preview`, `settlements:read`, `statements:read` and `budgets:read` are
advertised separately and each must be requested explicitly at registration and authorization.
Without a scope list, registration allows requests for
`expenses:read expenses:write reimbursements:write offline_access drafts:read drafts:write`, and later
scopes are never added to that list. Omitted authorization scope still means `expenses:read`. A client
registered without `expenses:read` must therefore specify its scopes to authorize.

Each of the six covers a single MCP tool. No other scope implies any of them, they do not imply each
other, and none works on the REST API. Reading and reviewing bill notices, and proposing or accepting
agreements, require a browser session in the selected household.

`budgets:read` covers `get_monthly_budget` only, including the person’s private limits in the
granted household. A refresh cannot add this permission. Clients registered without it must
register again and obtain fresh consent.

`POST /oauth/register` accepts RFC 7591 client metadata:

```json
{
	"client_name": "Expense Assistant",
	"redirect_uris": ["https://client.example/callback"],
	"grant_types": ["authorization_code", "refresh_token"],
	"response_types": ["code"],
	"token_endpoint_auth_method": "none"
}
```

Send JSON with 1–20 distinct redirect URIs. Use HTTPS or a loopback HTTP address, without
credentials or fragments. The response is `201` with a generated `client_id`, normalized
metadata and, only for `client_secret_post`, a one-time display of the `client_secret`.
Invalid metadata returns `400 invalid_request`. The endpoint is rate-limited.

## Authorization

`GET /oauth/authorize` requires `response_type=code`, `client_id`, the exact registered
`redirect_uri`, non-empty `state`, exact `resource`, a 43-character base64url `code_challenge`
and `code_challenge_method=S256`. Set `scope` explicitly for anything beyond `expenses:read`.
To request `offline_access`, include `refresh_token` in the client's registered grant types.

After sign-in, a member or administrator chooses one of their active households and approves or
denies the requested scopes together. The consent handler validates the request origin, signed-in
account and authorization fields again. Approval requires active membership and replaces the
grant for the same client, account, resource and household. Changing households in the web app
does not move the grant.

Approval redirects to the registered callback with a five-minute `code` and the original `state`.
Denial returns `error=access_denied` and `state`. Invalid client and callback requests stay on site.

## Scopes

| Scope                    | Allows                                                                          |
| ------------------------ | ------------------------------------------------------------------------------- |
| `expenses:read`          | Read expenses, balances, reports, saved splits and their private files          |
| `expenses:write`         | Create, edit and delete expenses                                                |
| `reimbursements:write`   | Record the person's own payments                                                |
| `offline_access`         | Receive a rotating refresh token                                                |
| `drafts:read`            | Read the person's own drafts and those shared in the household                  |
| `drafts:write`           | Create, edit, share and discard those drafts                                    |
| `bills:read`             | List the household's bills of a month with `list_household_bills`               |
| `bills:observe`          | Submit bill notices for review with `record_bill_observation`                   |
| `reimbursements:preview` | Calculate what a payment by the person would cover with `preview_reimbursement` |
| `settlements:read`       | Read household debts and suggested agreements with `get_settlement_plan`        |
| `statements:read`        | Read the person's own statements with `get_monthly_statement`                   |
| `budgets:read`           | Read personal and household budgets with `get_monthly_budget`                   |

### Draft permissions

A private draft is visible only to its author, so no earlier consent covers it.

- Every draft change returns its contents. Request `drafts:read` together with `drafts:write` at
  registration, authorization and refresh. Asking for write alone returns `invalid_scope`.
  Read alone is valid. Cuentala never adds access to private drafts on behalf of the client.
- Existing grants, access tokens and refresh tokens keep exactly their scopes. A refresh never adds
  `drafts:read` or `drafts:write`.
- Only a new consent grants them. The consent screen names them and says that private drafts are
  included. That consent replaces the earlier one for the same client ID, person and household.
  The client must request every scope it still needs. MCP and REST challenges include the prior
  consent. A fresh registration has a different client ID even if its name is identical. Previous
  connections remain active until revoked or expired. Disconnect each unwanted grant in Settings.
- A client registered for all four original scopes (`expenses:read`, `expenses:write`,
  `reimbursements:write`, `offline_access`) can request draft access without registering again.
  This exception applies only to drafts. Other clients must register again for missing scopes.
- Publishing also needs `expenses:write`. Draft permissions alone cannot change a balance.
- The REST draft routes accept browser sessions only. Bearer tokens reach drafts through MCP.

## Token endpoint

`POST /oauth/token` consumes `application/x-www-form-urlencoded`. For both grant types, include
`client_secret` in the form only for a client registered with `client_secret_post`.

Authorization-code grant requires `grant_type=authorization_code`, `code`, `client_id`, exact `redirect_uri`, `code_verifier`, and exact `resource`. It atomically consumes the code after client authentication and PKCE verification.

Refresh requires `grant_type=refresh_token`, `refresh_token`, `client_id` and exact `resource`.
Access tokens last one hour. Each refresh token lasts 90 days and is replaced on use.
Serialize refresh requests and store the new token before refreshing again. Reusing a predecessor
revokes both access and refresh tokens in that family.

Successful response:

```json
{
	"access_token": "opaque",
	"token_type": "Bearer",
	"expires_in": 3600,
	"scope": "expenses:read offline_access",
	"refresh_token": "opaque"
}
```

Code consumption and credential issuance are one conditional D1 transaction. Codes remain
redeemable after a rolled-back issuance failure. Concurrent redemption succeeds once. A refresh
may narrow the scopes on the current refresh token. Its replacement keeps that narrower set.
Omit `scope` to retain the current set. Restoring dropped permissions requires fresh consent.

OAuth errors use `invalid_request`, `invalid_client`, `invalid_grant`, `invalid_scope`, `unauthorized_client`, or `unsupported_grant_type`, include `Cache-Control: no-store`, and never echo credentials. Temporary storage failures return `503 temporarily_unavailable` with `Retry-After`; they do not count as invalid credentials. Errors include `request_id` and `X-Request-Id` for safe structured-log correlation. Rate limits increment atomically under concurrency; blocked attempts return `429` with `Retry-After`.

## Revocation

Send `token`, `client_id` and, for `client_secret_post`, `client_secret` as form data
(`application/x-www-form-urlencoded`) to `POST /oauth/revoke`. The endpoint ignores
`token_type_hint`. It returns `200` for successful revocation or an unknown token,
`401` for an invalid client and `503` on storage failure. Revoking a refresh token revokes
its family. Revoking an access token affects only that token.

## Connected applications

`GET /api/oauth/grants` returns `{ grants: [...] }` across the signed-in user's households.
Each entry includes `id`, `householdName`, `clientName`, `clientId`, `scopes`, `createdAt`,
`lastUsedAt`, `accessExpiresAt`, `refreshExpiresAt`, `refreshReuseDetected` and `status`
(`active`, `refreshable`, `awaiting_exchange` or `expired`). Match the public registration ID
(`clientId`) to distinguish applications with the same name.

Only the owner may call `DELETE /api/oauth/grants/{id}`. It revokes that grant, its codes and all its access and refresh tokens, then returns `204`. Both endpoints require a website session. Reload the connection list after success, a missing grant or an uncertain response. A new connection to the same application has its own grant ID and requires a separate decision.

## Bearer challenge

Protected endpoints return `401` with:

```text
WWW-Authenticate: Bearer resource_metadata="{origin}/.well-known/oauth-protected-resource"
```

For a valid token missing a REST permission, the API returns `403` with
`WWW-Authenticate: Bearer error="insufficient_scope", scope="..."`. MCP reports missing
permissions in the [tool result](mcp-tools.md#common-result).

A person's connected applications share 120 requests per minute across REST and MCP. Beyond that,
both answer `429` with `Retry-After: 60` before running anything. See [limits](account-access.md#límites-de-uso).

## Retention

Daily Workers maintenance removes codes and access tokens seven days after expiry, stale rate-limit rows and abandoned idempotency reservations after seven days, and unconsented clients after thirty days. Refresh predecessors are retained while any family member is live; entire families are removed thirty days after their last expiry. Completed expense idempotency records and consent history remain. Maintenance never calls external services and logs only aggregate counts or a fixed failure event.
