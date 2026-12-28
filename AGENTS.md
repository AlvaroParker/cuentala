# Cuentala

- Bind browser writes to the account and household shown in the tab with
  [householdRequestHeaders](apps/web/src/lib/api/household-header.ts). Cookies can change
  under an open form. Never fall back to cookies when `Authorization` is present.
- Keep OAuth grants bound to the household chosen at consent. New [scopes](docs/oauth.md#scopes)
  require explicit registration and consent. Preserve `DEFAULT_CLIENT_SCOPES` for clients
  that omit scopes.
- Moving out and losing access are separate. [Former members](docs/departures.md) can settle
  their own debts. Share proofs are household-visible. Direct transfer proofs stay private
  to sender and recipient, including in admin exports.
- Use whole CLP and `America/Santiago` calendar boundaries. Exclude historical foreign amounts
  from CLP totals. Never infer a missing `paid_on` from `created_at`.
- [Settlement coverage](docs/transfer-ledger.md) is already in `reimbursed_minor`. Agreements
  can reduce debt without a transfer. Only some unapplied money is [credit](apps/web/src/lib/db/payment-credit.ts).
- Use [expenseActorBatch or ledgerActorBatch](apps/web/src/lib/db/expense-history.ts) for
  access checks and D1 audit triggers. Recheck [reviewed facts](docs/expense-review.md) at
  commit time, even when the balance is unchanged.
- A failed response can follow a commit. Reuse the idempotency key for unchanged retries.
  D1 and R2 commit separately. [Reconcile uploads](apps/web/src/lib/services/files.ts) before deletion.
- Use `pnpm db:migrate:local` to preserve local D1 and R2. [PR checks](CONTRIBUTING.md#comprobaciones)
  include separate Miniflare tests and OpenNext packaging. Keep ZIP streaming in the
  [custom Worker](apps/web/custom-worker.ts) so a disconnect stops reads.
