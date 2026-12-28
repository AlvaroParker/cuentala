# Cuentala

## Household boundaries

- Roles and participant IDs are household-specific. Browser writes use
  [`householdRequestHeaders()`](apps/web/src/lib/api/household-header.ts) to identify the
  account and household shown in the tab. Cookies alone can change under an open form.
- [Actor resolution](apps/web/src/lib/auth/actor.ts) never falls back to cookies when
  `Authorization` is present. OAuth grants stay bound to the household chosen at consent.
  New [MCP permissions](docs/oauth.md#scopes) require explicit registration and consent.
  Expanding `DEFAULT_CLIENT_SCOPES` would change what clients omitting scopes can request.
- Moving out and losing access are separate events. [Former members](docs/departures.md)
  can settle their own outstanding obligations without regaining access to the household.
- Members can see proofs attached to expense shares. Proofs attached directly to transfers
  are private to sender and recipient, even in household exports. Admins get no exception.

## Financial changes

- New amounts are whole Chilean pesos. Keep historical foreign amounts out of CLP totals.
  [Monthly statements](docs/monthly-statements.md) use `America/Santiago` calendar boundaries.
  A missing `paid_on` stays unknown even when `created_at` is available.
- A transfer can cover several expenses. An agreement can reduce debt without a transfer.
  `reimbursed_minor` already includes settlement coverage. Unapplied money is not always
  [reusable credit](apps/web/src/lib/db/payment-credit.ts). See the [ledger](docs/transfer-ledger.md).
- D1 triggers maintain history and enforce financial rules.
  [`expenseActorBatch` and `ledgerActorBatch`](apps/web/src/lib/db/expense-history.ts)
  recheck access and supply the audit identity in the same transaction as the writes.
  Revalidate [reviewed facts](docs/expense-review.md) at commit time. A balance can stay
  unchanged while the underlying payment or proof changes.
- A failed response can follow a successful commit. Reuse the original idempotency key
  for an unchanged retry. D1 and R2 commit separately. [Reconcile uploads](apps/web/src/lib/services/files.ts)
  before deleting an object that a committed row may reference.

## Development and verification

- Use `pnpm db:migrate:local` to preserve data. Both `pnpm run init` and `pnpm db:reset:local`
  erase local D1 and R2 state.
- `pnpm test` skips Miniflare. Run `pnpm test:integration` for D1 and R2. From the root,
  `pnpm test:integration tests/integration/household-migration.test.ts` exercises an
  upgrade with existing data. Some [upgrades](docs/deployment.md#actualizaciones) require
  an intermediate Worker.
- `pnpm cf:build` exercises the OpenNext packaging step that `pnpm build` skips.
  The [custom Worker](apps/web/custom-worker.ts) runs scheduled jobs and streams ZIP exports
  directly because the Node adapter keeps reading after a client disconnects.
  See [CONTRIBUTING.md](CONTRIBUTING.md#comprobaciones) for PR checks.

## Git commits

Keep the user's configured Git identity and signing key. For Codex-assisted commits,
append this trailer after a blank line in the commit message.

```text
Co-authored-by: codex <codex@openai.com>
```
