import { makeZip } from "client-zip";
import { z } from "zod";
import { authorizeHouseholdAdmin, authorizeHouseholdMember } from "@/lib/api/authorization";
import {
	accountLimitResponse,
	databaseErrorResponse,
	forbiddenResponse,
	validationErrorResponse,
} from "@/lib/api/server";
import { EXPORT_HOURLY_LIMIT } from "@/lib/const/account-limits";
import { consumeAccountRateLimit } from "@/lib/db/account-rate-limits";
import { getBindings } from "@/lib/db/bindings";
import { readFinancialExport, UnsupportedExportCurrency } from "@/lib/db/financial-export";
import { financialExportFiles } from "@/lib/services/financial-export";

const ExportOptions = z.strictObject({
	scope: z.enum(["personal", "household"]),
	attachments: z.enum(["0", "1"]).default("0"),
});

export async function GET(request: Request) {
	const options = ExportOptions.safeParse(Object.fromEntries(new URL(request.url).searchParams));
	if (!options.success) return validationErrorResponse(options.error);
	const { scope, attachments } = options.data;
	const authorize = scope === "household" ? authorizeHouseholdAdmin : authorizeHouseholdMember;
	const authorization = await authorize(request);
	if (!authorization.allowed) return authorization.response;
	const allowed = await consumeAccountRateLimit(
		"export",
		authorization.actor.userId,
		EXPORT_HOURLY_LIMIT,
	);
	if (allowed.err) return databaseErrorResponse();
	if (!allowed.val) return accountLimitResponse();
	const result = await readFinancialExport(authorization.actor, scope);
	if (result.err && result.val.cause instanceof UnsupportedExportCurrency) {
		return Response.json(
			{
				code: "UNSUPPORTED_CURRENCY",
				message:
					"Hay gastos en otra moneda. La copia solo admite pesos chilenos. Pide ayuda a quien administra la instalación.",
			},
			{ status: 422, headers: { "Cache-Control": "private, no-store" } },
		);
	}
	if (result.err) return databaseErrorResponse();
	if (!result.val) return forbiddenResponse();

	const file = scope === "household" ? "casa" : "personal";
	const { deliverExport, RECEIPTS } = getBindings();
	const files = financialExportFiles(result.val, attachments === "1" ? RECEIPTS : undefined);
	const archive = new Response(makeZip(files), {
		headers: {
			"Cache-Control": "private, no-store",
			"Content-Disposition": `attachment; filename="cuentala-${file}.zip"`,
			"Content-Type": "application/zip",
			"X-Content-Type-Options": "nosniff",
		},
	});
	if (!deliverExport) return archive;
	deliverExport(archive);
	return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
}
