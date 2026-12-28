import { after, NextResponse } from "next/server";
import { confirmWithCurrentPassword } from "@/lib/api/current-password";
import { accountConflictResponse, lastAdminResponse } from "@/lib/api/household-responses";
import {
	accountLimitResponse,
	databaseErrorResponse,
	unauthorizedResponse,
	validationErrorResponse,
} from "@/lib/api/server";
import { authenticateRequestAccount } from "@/lib/auth/actor";
import { PROFILE_CHANGE_HOURLY_LIMIT } from "@/lib/const/account-limits";
import { deleteOwnAccount } from "@/lib/db/account-deletion";
import { consumeAccountRateLimit } from "@/lib/db/account-rate-limits";
import { getBindings } from "@/lib/db/bindings";
import { updateOwnProfile } from "@/lib/db/users";
import { deletePendingFiles } from "@/lib/services/file-deletions";
import { AccountDeletionInputSchema, ProfileInputSchema } from "@/lib/types/user";

export async function PATCH(request: Request): Promise<Response> {
	const authenticated = await authenticateRequestAccount(request);
	if (authenticated.kind === "storage_error") return databaseErrorResponse();
	if (authenticated.kind !== "authenticated") return unauthorizedResponse();
	const body: unknown = await request.json().catch(() => null);
	const parsed = ProfileInputSchema.safeParse(body);
	if (!parsed.success) return validationErrorResponse(parsed.error);
	const allowed = await consumeAccountRateLimit(
		"profile_change",
		authenticated.account.id,
		PROFILE_CHANGE_HOURLY_LIMIT,
	);
	if (allowed.err) return databaseErrorResponse();
	if (!allowed.val) return accountLimitResponse();
	const result = await updateOwnProfile(authenticated.account.id, parsed.data);
	if (result.err) return databaseErrorResponse();
	if (result.val === "not_found") return unauthorizedResponse();
	if (result.val === "email_locked") {
		const message = "Cambia tu correo en la sección Correo de Ajustes. Recarga la página.";
		return NextResponse.json({ errors: { email: [message] }, message }, { status: 409 });
	}
	if (result.val === "username_taken") return accountConflictResponse("username_taken");
	return new Response(null, { status: 204 });
}

/** Deletes the account for good. See docs/account-deletion.md for what goes and what stays. */
export async function DELETE(request: Request): Promise<Response> {
	const authenticated = await authenticateRequestAccount(request);
	if (authenticated.kind === "storage_error") return databaseErrorResponse();
	if (authenticated.kind !== "authenticated") return unauthorizedResponse();
	const body: unknown = await request.json().catch(() => null);
	const parsed = AccountDeletionInputSchema.safeParse(body);
	if (!parsed.success) return validationErrorResponse(parsed.error);
	const { account } = authenticated;
	const confirmed = await confirmWithCurrentPassword(request, account.username, () =>
		deleteOwnAccount(account.id, parsed.data.currentPassword, parsed.data.erasedHouseholdIds),
	);
	if ("response" in confirmed) return confirmed.response;
	if (confirmed.outcome === "last_admin") return lastAdminResponse();
	if (confirmed.outcome === "pending_redirect") {
		return NextResponse.json(
			{
				code: "PENDING_REDIRECT",
				message:
					"Falta que digas qué pasó con un pago desviado. Respóndelo en Simplificar deudas o, si ya saliste de esa casa, entra a ella desde Tus casas.",
			},
			{ status: 409 },
		);
	}
	if (confirmed.outcome === "changed") {
		return NextResponse.json(
			{
				code: "DELETION_CHANGED",
				message:
					"Cambió lo que pasará con tus casas. Vuelve a leer qué se borrará antes de confirmar.",
			},
			{ status: 409 },
		);
	}
	const { DB, RECEIPTS } = getBindings();
	// The records are gone already. The daily maintenance retries any file left behind.
	after(() => deletePendingFiles(DB, RECEIPTS));
	return new Response(null, { status: 204 });
}
