# Connect an MCP client to Cuentala

Use an isolated test household with fictional purchases, payments and attachments. Some checks
below change balances or revoke credentials.

## Start the server

1. Follow the [local setup instructions](../README.md#desarrollo-local) and create a household.
   Invite a second test account for the expense and payment checks.
2. For an external connector, set `APP_BASE_URL` in `apps/web/.dev.vars` to a stable HTTPS origin
   and restart `pnpm dev` behind that origin. For a deployed Worker, configure
   [the Worker and its bindings](deployment.md#2-configura-el-worker) instead.
3. Point the client at `https://gastos.example.com/mcp`, substituting your origin. Select
   Streamable HTTP. The [OAuth resource](oauth.md#discovery) is `https://gastos.example.com`
   without a trailing slash or `/mcp`.

## Authorize a connection

A client with OAuth discovery can handle registration and sign-in. For a manual test:

1. [Register a client](oauth.md#dynamic-registration) with its exact callback URI, both
   `authorization_code` and `refresh_token` grant types, and scope
   `expenses:read offline_access`.
2. Open `/oauth/authorize` with the returned `client_id`, `redirect_uri`, `response_type=code`,
   non-empty `state`, the same `scope`, the origin as `resource`, and the PKCE
   `code_challenge` and `code_challenge_method=S256`.
3. Sign in, choose a household and approve. Verify the callback's `state`. Exchange the code
   at [`/oauth/token`](oauth.md#token-endpoint) with the original verifier, callback and resource.
4. Call `GET /api/dashboard` with `Authorization: Bearer <access_token>`. The household is
   fixed at consent, even if you select another one in the web app.

## Verify the connection

The current SDK supports MCP through `2025-11-25`. A client may first probe with
`MCP-Protocol-Version: 2026-07-28`. The SDK returns HTTP 400 with JSON-RPC code `-32000` for
that unsupported header on a discovery request. Under the
[Streamable HTTP fallback rules](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http#backward-compatibility),
a client that supports both versions can then use `initialize` (200), `notifications/initialized`
(202) and `tools/list` (200) on the same endpoint. A successful fallback is expected. If the
client rejects a tool after receiving the list, check the [serialized schemas](mcp-tools.md#schema-compatibility).

- Initialize the client and run `tools/list`. Compare the version with the
  [server](../apps/web/src/lib/mcp/server.ts) and permissions with the
  [tool contract](mcp-tools.md). Run `get_expense_reference_data` and check the
  household, participant, role and capabilities. Compare `get_my_balance` with the web app.
- With the read-only connection, call `list_expense_drafts` with `{}`. Expect
  `INSUFFICIENT_SCOPE`. A POST to `/mcp` without a token returns a bearer challenge.
  GET and DELETE return `405`.
- Rotate the refresh token once and verify the new access token works. Disconnect the client
  in **Ajustes → Asistentes de IA** and verify the next authenticated request returns `401`.
  Test predecessor reuse on a separate connection. It revokes the entire token family, so
  the successor must also fail.

## Check optional workflows

Register a separate test client for each set of [scopes](oauth.md#scopes) and request those same
scopes at authorization. A refresh cannot add them.

- **Expenses and payments** (`expenses:read expenses:write reimbursements:write`). Create an
  expense twice with the same key and check that both calls return the same ID. Attach a test
  receipt and read it with `read_expense_receipt`. Run `preview_full_reimbursement` as the debtor,
  change an obligation and verify that `record_full_reimbursement` returns `BULK_PAYMENT_CHANGED`.
  Confirm the new preview, submit it and repeat the call. The retry should replay the payment.
- **Drafts** (`drafts:read drafts:write expenses:read expenses:write`). Create a draft, open
  `reviewUrl` and edit it in the browser. Verify that publishing the older version fails.
  Publishing the reviewed version twice should return the same `expenseId`. Check duplicate
  handling with a second draft using the [draft contract](mcp-tools.md#publishing).
- **Bills** (`bills:read bills:observe`). List the billing month, submit an
  [observation](mcp-tools.md#record_bill_observation) and check its review link.
  `list_expenses` must return `INSUFFICIENT_SCOPE`.
- **Reports** (`reimbursements:preview settlements:read statements:read budgets:read`).
  Compare the payment preview, settlement plan, monthly statement and personal budget with the
  web app. These tools leave balances unchanged. `get_monthly_budget` takes both a month and
  a scope, for example `{"month":"2026-12","scope":"personal"}`.

## Automated checks

Run these from the repository root. The tests use local fixtures. Verify external connector
support, including refresh and file uploads, separately against an HTTPS test deployment.

```sh
pnpm web exec vitest run tests/unit/mcp-server.test.ts tests/unit/oauth.test.ts
pnpm web exec vitest run --config vitest.integration.config.ts tests/integration/mcp tests/integration/oauth
```

See the [contributor guide](../CONTRIBUTING.md#comprobaciones) for the full set of checks.
