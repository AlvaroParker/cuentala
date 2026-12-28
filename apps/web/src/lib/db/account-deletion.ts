import "server-only";

import type { Result } from "ts-results";
import { DELETED_ACCOUNT_NAME } from "@/lib/const/account-deletion";
import { getDatabase } from "@/lib/db/bindings";
import { isLastAdminViolation } from "@/lib/db/households";
import { type DbError, safeDbCall } from "@/lib/db/safe-db-call";
import { createId } from "@/lib/util/ids";
import { verifyPassword } from "@/lib/util/password";

export type AccountDeletionOutcome =
	"changed" | "deleted" | "last_admin" | "pending_redirect" | "wrong_password";

export interface HouseholdDeletionEffect {
	/** Whether the household goes too, because nobody else has an account in it. */
	erased: boolean;
	id: string;
	name: string;
}

/** For a membership `p`: nobody else in that household, past or present, still has an account. */
const NOBODY_ELSE_SQL = `NOT EXISTS (
	SELECT 1 FROM participants other JOIN app_users u ON u.id = other.user_id
	WHERE other.household_id = p.household_id AND other.user_id <> p.user_id AND u.deleted_at IS NULL
)`;

/**
 * A payment sent to someone else after an agreement, in a household that continues. Only the person
 * who paid can say where the money went, and until then the others cannot correct those expenses.
 */
const PENDING_REDIRECT_SQL = `SELECT 1 FROM pending_redirects r
	JOIN participants p ON p.id = r.payer_id
	WHERE p.user_id = ?1 AND NOT (${NOBODY_ELSE_SQL})`;

/**
 * A household whose fate is no longer the one the person reviewed. `?` receives the JSON list of the
 * households shown as erased, so losing one that was going to stay always needs another look.
 */
const changedEffectSql = (reviewed: string) => `SELECT 1 FROM participants p
	WHERE p.user_id = ?1
	  AND (${NOBODY_ELSE_SQL}) <> (p.household_id IN (SELECT value FROM json_each(${reviewed})))`;

const ERASED = "(SELECT household_id FROM household_erasures)";
const ERASED_EXPENSES = `(SELECT id FROM expenses WHERE household_id IN ${ERASED})`;
const ERASED_SHARES = `(SELECT id FROM expense_shares WHERE expense_id IN ${ERASED_EXPENSES})`;
const ERASED_TRANSFERS = `(SELECT id FROM reimbursements WHERE household_id IN ${ERASED})`;
const ERASED_SETTLEMENTS = `(SELECT id FROM settlements WHERE household_id IN ${ERASED})`;
const ERASED_DEPARTURES = `(SELECT id FROM departures WHERE household_id IN ${ERASED})`;
const ERASED_GRANTS = `(SELECT id FROM oauth_grants WHERE household_id IN ${ERASED})`;
const ERASED_PROOFS = `expense_id IN ${ERASED_EXPENSES} OR reimbursement_id IN ${ERASED_TRANSFERS}`;

/** Every place that names a stored file of the erased households. D1 limits how many a UNION takes. */
const ERASED_FILES_SQL = [
	`SELECT receipt_object_key AS object_key FROM expenses WHERE household_id IN ${ERASED}`,
	`SELECT object_key FROM expense_share_payment_proofs WHERE share_id IN ${ERASED_SHARES}`,
	`SELECT object_key FROM reimbursement_proofs WHERE ${ERASED_PROOFS}`,
	`SELECT proof_key AS object_key FROM reimbursements WHERE household_id IN ${ERASED}`,
	`SELECT receipt_object_key AS object_key FROM expense_drafts WHERE household_id IN ${ERASED}`,
	`SELECT invoice_key AS object_key FROM household_bills WHERE household_id IN ${ERASED}`,
];

/** Children before parents: most references are RESTRICT, so the order matters. */
const ERASE_HOUSEHOLDS_SQL = [
	`DELETE FROM payment_decisions WHERE allocation_id IN (
	   SELECT id FROM reimbursement_allocations WHERE reimbursement_id IN ${ERASED_TRANSFERS})`,
	`DELETE FROM reimbursement_allocations WHERE reimbursement_id IN ${ERASED_TRANSFERS}`,
	`DELETE FROM expense_share_payment_proofs WHERE share_id IN ${ERASED_SHARES}`,
	// Removing a proof from a share leaves a row without a share that only names the file.
	`DELETE FROM expense_share_payment_proofs WHERE share_id IS NULL
	   AND object_key IN (SELECT object_key FROM file_deletions)`,
	`DELETE FROM reimbursement_proofs WHERE ${ERASED_PROOFS}`,
	`DELETE FROM settlement_redirects WHERE settlement_id IN ${ERASED_SETTLEMENTS}`,
	`DELETE FROM settlement_lines WHERE settlement_id IN ${ERASED_SETTLEMENTS}`,
	`DELETE FROM settlement_participants WHERE settlement_id IN ${ERASED_SETTLEMENTS}`,
	`DELETE FROM settlements WHERE household_id IN ${ERASED}`,
	`DELETE FROM bill_observations WHERE household_id IN ${ERASED}`,
	`DELETE FROM household_bills WHERE household_id IN ${ERASED}`,
	`DELETE FROM departure_charge_parts WHERE charge_id IN (
	   SELECT id FROM departure_charges WHERE departure_id IN ${ERASED_DEPARTURES})`,
	`DELETE FROM departure_charges WHERE departure_id IN ${ERASED_DEPARTURES}`,
	`DELETE FROM departure_events WHERE departure_id IN ${ERASED_DEPARTURES}`,
	`DELETE FROM departure_statements WHERE departure_id IN ${ERASED_DEPARTURES}`,
	`DELETE FROM departures WHERE household_id IN ${ERASED}`,
	`DELETE FROM reimbursements WHERE household_id IN ${ERASED}`,
	`DELETE FROM expense_drafts WHERE household_id IN ${ERASED}`,
	`DELETE FROM mcp_idempotency_records
	   WHERE household_id IN ${ERASED} OR expense_id IN ${ERASED_EXPENSES}`,
	`DELETE FROM expense_shares WHERE expense_id IN ${ERASED_EXPENSES}`,
	`DELETE FROM expense_history WHERE expense_id IN ${ERASED_EXPENSES}`,
	`DELETE FROM expenses WHERE household_id IN ${ERASED}`,
	`DELETE FROM expense_expectations WHERE household_id IN ${ERASED}`,
	`DELETE FROM monthly_budgets WHERE household_id IN ${ERASED}`,
	`DELETE FROM split_presets WHERE household_id IN ${ERASED}`,
	`DELETE FROM notification_deliveries WHERE household_id IN ${ERASED}`,
	`DELETE FROM notification_preferences WHERE household_id IN ${ERASED}`,
	`DELETE FROM notification_defaults WHERE household_id IN ${ERASED}`,
	`DELETE FROM household_information_items WHERE household_id IN ${ERASED}`,
	`DELETE FROM expense_kinds WHERE household_id IN ${ERASED}`,
	`UPDATE oauth_refresh_tokens SET rotated_at = NULL, replaced_by_token_id = NULL
	   WHERE grant_id IN ${ERASED_GRANTS}`,
	`DELETE FROM oauth_refresh_tokens WHERE grant_id IN ${ERASED_GRANTS}`,
	`DELETE FROM oauth_access_tokens WHERE grant_id IN ${ERASED_GRANTS}`,
	`DELETE FROM oauth_authorization_codes WHERE grant_id IN ${ERASED_GRANTS}`,
	`DELETE FROM oauth_grants WHERE household_id IN ${ERASED}`,
	`DELETE FROM household_invitations WHERE household_id IN ${ERASED}`,
	`DELETE FROM household_creation_invitations WHERE created_household_id IN ${ERASED}`,
	`UPDATE app_users SET retired_participant_id = NULL WHERE retired_participant_id IN (
	   SELECT id FROM participants WHERE household_id IN ${ERASED})`,
	`DELETE FROM participants WHERE household_id IN ${ERASED}`,
	`DELETE FROM households WHERE id IN ${ERASED}`,
	"DELETE FROM household_erasures",
];

/**
 * Deletes what belongs only to this person. `?1` is the account and `?2` the moment of deletion, so
 * none of this runs unless the first statement of the batch deleted the account.
 */
const ME = "(SELECT id FROM app_users WHERE id = ?1 AND deleted_at = ?2)";
const MY_GRANTS = `(SELECT id FROM oauth_grants WHERE user_id IN ${ME})`;
const MY_PRIVATE_DRAFTS = `created_by_user_id IN ${ME} AND visibility = 'private'`;
const ERASE_PERSON_SQL = [
	`INSERT OR IGNORE INTO file_deletions (object_key, created_at)
	   SELECT receipt_object_key, ?2 FROM expense_drafts
	   WHERE ${MY_PRIVATE_DRAFTS} AND receipt_object_key IS NOT NULL`,
	`UPDATE household_bills SET draft_id = NULL
	   WHERE draft_id IN (SELECT id FROM expense_drafts WHERE ${MY_PRIVATE_DRAFTS})`,
	`DELETE FROM expense_drafts WHERE ${MY_PRIVATE_DRAFTS}`,
	`DELETE FROM monthly_budgets
	   WHERE owner_id IN (SELECT id FROM participants WHERE user_id IN ${ME})`,
	`DELETE FROM participant_bank_accounts
	   WHERE participant_id IN (SELECT id FROM participants WHERE user_id IN ${ME})`,
	`DELETE FROM notification_deliveries WHERE user_id IN ${ME}`,
	`DELETE FROM notification_preferences WHERE user_id IN ${ME}`,
	`DELETE FROM mcp_idempotency_records WHERE user_id IN ${ME}`,
	`DELETE FROM household_migration_accounts WHERE user_id IN ${ME}`,
	`DELETE FROM account_sessions WHERE user_id IN ${ME}`,
	`DELETE FROM account_email_tokens WHERE user_id IN ${ME}`,
	`UPDATE oauth_refresh_tokens SET rotated_at = NULL, replaced_by_token_id = NULL
	   WHERE grant_id IN ${MY_GRANTS}`,
	`DELETE FROM oauth_refresh_tokens WHERE grant_id IN ${MY_GRANTS}`,
	`DELETE FROM oauth_access_tokens WHERE grant_id IN ${MY_GRANTS}`,
	`DELETE FROM oauth_authorization_codes WHERE grant_id IN ${MY_GRANTS}`,
	// A bill sent by an application keeps pointing to the revoked permission it used.
	`DELETE FROM oauth_grants WHERE user_id IN ${ME}
	   AND NOT EXISTS (SELECT 1 FROM bill_observations o WHERE o.grant_id = oauth_grants.id)`,
	`UPDATE participants
	   SET name = '${DELETED_ACCOUNT_NAME}', slug = lower('member-' || id), email = NULL, updated_at = ?2
	   WHERE user_id IN ${ME}`,
];

/** What deleting the account would do to each household it is or was part of. */
export function listDeletionEffects(
	userId: string,
	database: D1Database = getDatabase(),
): Promise<Result<HouseholdDeletionEffect[], DbError>> {
	return safeDbCall(async () => {
		const rows = await database
			.prepare(
				`SELECT h.id, h.name, (${NOBODY_ELSE_SQL}) AS erased
				 FROM participants p JOIN households h ON h.id = p.household_id
				 WHERE p.user_id = ? ORDER BY lower(h.name), h.id`,
			)
			.bind(userId)
			.all<{ erased: number; id: string; name: string }>();
		return rows.results.map((row) => ({ ...row, erased: row.erased === 1 }));
	});
}

/**
 * Deletes the account in one transaction. A household where nobody else has an account goes with it,
 * including its files. In any other household the shared expenses and payments stay, because they are
 * also the records of the people in it, but they no longer say who this person was.
 *
 * `reviewedErasures` are the households the person was told would be erased.
 */
export function deleteOwnAccount(
	userId: string,
	currentPassword: string,
	reviewedErasures: string[],
	database: D1Database = getDatabase(),
	now: Date = new Date(),
): Promise<Result<AccountDeletionOutcome, DbError>> {
	return safeDbCall(async () => {
		const account = await database
			.prepare("SELECT password_hash FROM app_users WHERE id = ? AND disabled_at IS NULL")
			.bind(userId)
			.first<{ password_hash: string }>();
		if (!account || !(await verifyPassword(currentPassword, account.password_hash)))
			return "wrong_password";
		const timestamp = now.toISOString();
		const reviewed = JSON.stringify(reviewedErasures);
		try {
			const [deleted] = await database.batch([
				// The triggers on `disabled_at` end every membership, session and connected application,
				// and refuse to leave other people in a household without an admin.
				database
					.prepare(
						`UPDATE app_users
						 SET deleted_at = ?2, disabled_at = ?2, updated_at = ?2, username = ?4,
						     display_name = '${DELETED_ACCOUNT_NAME}', password_hash = 'deleted', email = NULL,
						     verified_email = NULL, email_verified_at = NULL, retired_participant_id = NULL
						 WHERE id = ?1 AND password_hash = ?3 AND disabled_at IS NULL
						   AND NOT EXISTS (${PENDING_REDIRECT_SQL})
						   AND NOT EXISTS (${changedEffectSql("?5")})
						 RETURNING id`,
					)
					.bind(
						userId,
						timestamp,
						account.password_hash,
						`eliminada-${createId().toLowerCase()}`,
						reviewed,
					),
				...ERASE_PERSON_SQL.map((sql) => database.prepare(sql).bind(userId, timestamp)),
				database
					.prepare(
						`INSERT INTO household_erasures (household_id)
						 SELECT p.household_id FROM participants p
						 WHERE p.user_id IN ${ME} AND ${NOBODY_ELSE_SQL}`,
					)
					.bind(userId, timestamp),
				...ERASED_FILES_SQL.map((files) =>
					database
						.prepare(
							`INSERT OR IGNORE INTO file_deletions (object_key, created_at)
							 SELECT object_key, ?1 FROM (${files}) WHERE object_key IS NOT NULL`,
						)
						.bind(timestamp),
				),
				...ERASE_HOUSEHOLDS_SQL.map((sql) => database.prepare(sql)),
			]);
			if (deleted.results.length === 1) return "deleted";
		} catch (cause) {
			if (isLastAdminViolation(cause)) return "last_admin";
			throw cause;
		}
		const reason = await database
			.prepare(
				`SELECT EXISTS (${PENDING_REDIRECT_SQL}) AS redirect,
				        EXISTS (${changedEffectSql("?2")}) AS changed`,
			)
			.bind(userId, reviewed)
			.first<{ changed: number; redirect: number }>();
		if (reason?.redirect) return "pending_redirect";
		return reason?.changed ? "changed" : "wrong_password";
	});
}
