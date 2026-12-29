import "server-only";

import { UPLOAD_HOURLY_LIMIT } from "@/lib/const/account-limits";
import { consumeAccountRateLimit } from "@/lib/db/account-rate-limits";
import { getBindings } from "@/lib/db/bindings";
import type { MemberActor } from "@/lib/types/actor";

interface PrivateFile {
	bytes: Uint8Array;
	contentType: string;
	objectKey: string;
}

/**
 * Every private upload goes through here, so one account cannot fill the storage. Throws when the
 * file was not stored, including when the account reached its limit.
 */
export async function storePrivateFile(
	actor: Pick<MemberActor, "userId">,
	file: PrivateFile,
	storage: { database?: D1Database; receipts?: R2Bucket } = {},
): Promise<void> {
	const allowed = await consumeAccountRateLimit(
		"upload",
		actor.userId,
		UPLOAD_HOURLY_LIMIT,
		storage.database,
	);
	if (allowed.err || !allowed.val) throw new Error("The account cannot store more files now.");
	await (storage.receipts ?? getBindings().RECEIPTS).put(file.objectKey, file.bytes, {
		httpMetadata: { contentType: file.contentType },
	});
}
