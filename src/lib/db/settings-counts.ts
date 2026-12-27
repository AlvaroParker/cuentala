import "server-only";

import { getDatabase } from "@/lib/db/bindings";
import { activeAdminSql, activeMembershipSql } from "@/lib/db/membership-sql";
import { safeDbCall } from "@/lib/db/safe-db-call";

interface HouseholdCounts {
	people: number;
	categories: number;
	presets: number;
}

/** The three admin shortcuts need totals only. Do not fetch private contact or bank details. */
export function householdCounts(householdId: string, userId: string, db = getDatabase()) {
	return safeDbCall(() =>
		db
			.prepare(
				`SELECT
				   (SELECT COUNT(*) FROM participants p
				    WHERE p.household_id = ?1 AND ${activeMembershipSql("p")}) AS people,
				   (SELECT COUNT(*) FROM expense_kinds WHERE household_id = ?1) AS categories,
				   (SELECT COUNT(*) FROM split_presets WHERE household_id = ?1) AS presets
				 WHERE ${activeAdminSql("?1", "?2")}`,
			)
			.bind(householdId, userId)
			.first<HouseholdCounts>(),
	);
}

/** Match the archive condition in endMembership, including disabled and former accounts. */
export function soleMemberships(userId: string, db = getDatabase()) {
	return safeDbCall(async () => {
		const rows = await db
			.prepare(
				`SELECT p.household_id FROM participants p
				 WHERE p.user_id = ?1 AND ${activeMembershipSql("p")}
				   AND NOT EXISTS (
				     SELECT 1 FROM participants other
				     WHERE other.household_id = p.household_id AND other.user_id <> ?1
				       AND ${activeMembershipSql("other")}
				   )`,
			)
			.bind(userId)
			.all<{ household_id: string }>();
		return new Set(rows.results.map((row) => row.household_id));
	});
}

/** Count applications, not individual grants. A pending authorization or expired grant has no access. */
export function connectedApplicationCount(userId: string, db = getDatabase(), now = new Date()) {
	return safeDbCall(() =>
		db
			.prepare(
				`SELECT COUNT(DISTINCT g.client_id) AS apps
				 FROM oauth_grants g
				 JOIN oauth_clients c ON c.id = g.client_id AND c.revoked_at IS NULL
				 JOIN households h ON h.id = g.household_id AND h.archived_at IS NULL
				 WHERE g.user_id = ?1 AND g.revoked_at IS NULL
				   AND (EXISTS (SELECT 1 FROM oauth_access_tokens t
				                WHERE t.grant_id = g.id AND t.revoked_at IS NULL AND t.expires_at > ?2)
				     OR EXISTS (SELECT 1 FROM oauth_refresh_tokens t
				                WHERE t.grant_id = g.id AND t.revoked_at IS NULL
				                  AND t.rotated_at IS NULL AND t.expires_at > ?2))`,
			)
			.bind(userId, now.toISOString())
			.first<number>("apps"),
	);
}
