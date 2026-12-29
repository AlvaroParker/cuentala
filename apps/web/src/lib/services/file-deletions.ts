import "server-only";

import { type DbError, safeDbCall } from "@/lib/db/safe-db-call";
import type { Result } from "ts-results";

/** R2 accepts at most 1,000 keys per request. */
const BATCH_SIZE = 500;
const MAX_BATCHES = 20;

/**
 * Deletes the files of records that no longer exist. A file leaves the list only after storage
 * confirms, so whatever fails here is tried again by the daily maintenance.
 */
export function deletePendingFiles(
	database: D1Database,
	receipts: R2Bucket,
): Promise<Result<{ filesDeleted: number }, DbError>> {
	return safeDbCall(async () => {
		let filesDeleted = 0;
		for (let batch = 0; batch < MAX_BATCHES; batch++) {
			const pending = await database
				.prepare("SELECT object_key FROM file_deletions ORDER BY created_at, object_key LIMIT ?")
				.bind(BATCH_SIZE)
				.all<{ object_key: string }>();
			const keys = pending.results.map((row) => row.object_key);
			if (keys.length === 0) break;
			await receipts.delete(keys);
			await database
				.prepare("DELETE FROM file_deletions WHERE object_key IN (SELECT value FROM json_each(?))")
				.bind(JSON.stringify(keys))
				.run();
			filesDeleted += keys.length;
		}
		return { filesDeleted };
	});
}
