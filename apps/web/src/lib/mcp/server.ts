import { ExpenseUpdatePreviewSchema } from "@/lib/types/expense-update";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
	ListToolsRequestSchema,
	type CallToolResult,
	type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { HOUSEHOLD_ROLES } from "@/lib/const/roles";
import type { OAuthActor } from "@/lib/types/actor";
import { BillObservationInput } from "@/lib/types/bill-observations";
import { HouseholdBillQuery, HouseholdBillReference } from "@/lib/types/household-bills";
import { BudgetQuery, BudgetReadReport } from "@/lib/types/monthly-budgets";
import type { OAuthScope } from "@/lib/types/oauth";
import { AllocatedReceiptSchema, ItemizationInputSchema } from "@/lib/types/itemization";
import {
	ExpectedRemainingSchema,
	ExpenseShareAllocationSchema,
	ExpenseDateSchema,
} from "@/lib/types/expense";
import {
	ExpenseComparisonInputSchema,
	ExpenseComparisonSchema,
	ExpenseTrendsInputSchema,
	ExpenseTrendsSchema,
	MySpendingInputSchema,
	MySpendingSchema,
} from "@/lib/types/spending-insights";
import { DuplicateExpenseMatch } from "@/lib/db/duplicate-expenses";
import { ExpenseItemHit, ExpenseItemQuery } from "@/lib/db/expense-item-search";
import { ProductHistoryQuery } from "@/lib/types/product-history";
import { RecordReimbursementSchema, ReimbursementResultSchema } from "@/lib/types/reimbursement";
import { ExpenseHistoryEvent, ExpenseHistoryQuery } from "@/lib/db/expense-history";
import { RestoreImpactSchema } from "@/lib/db/restore-expense";
import {
	ExpectationInput,
	ExpectedExpenseQuery,
	ExpectedExpenseSchema,
} from "@/lib/db/expected-expenses";
import { DRAFT_PUBLISH_SCOPES, DRAFT_READ_SCOPES, DRAFT_WRITE_SCOPES } from "@/lib/oauth/constants";
import { DraftVersionSchema, ExpenseDraftVisibilitySchema } from "@/lib/types/expense-draft";
import { AcknowledgedDuplicatesSchema } from "@/lib/types/expense-review";
import {
	DraftContentInputSchema,
	DraftDuplicateSchema,
	DraftReviewSchema,
	DraftSchema,
	DraftSummarySchema,
	PresetQuerySchema,
	PresetSchema,
} from "./draft-schemas";
import * as drafts from "./draft-tools";
import * as handlers from "./tools";
import { McpInlineFileSchema, McpRemoteFileSchema } from "./files";
import {
	MonthlyStatementInputSchema,
	MonthlyStatementSchema,
	ReimbursementPreviewInputSchema,
	ReimbursementPreviewSchema,
	SettlementPlanSchema,
} from "./report-schemas";
import * as reports from "./report-tools";
import { mcpBusinessError } from "./results";
import {
	BalanceSchema,
	BulkPaymentPreviewSchema,
	DebtInputSchema,
	DebtSchema,
	DuplicateQuerySchema,
	ExpenseSchema,
	FileMetadataSchema,
	KindSchema,
	PageSchema,
	ParticipantSchema,
	PaymentSchema,
	ProductHistorySchema,
	ReportInputSchema,
	ReportSchema,
	ShareSchema,
	expenseInputShape,
	expensePatchShape,
} from "./schemas";

// A client that ran tools/list on this version can receive a committed reply from the
// previous Worker during rollback. Only the ledger additions can be absent on the wire.
// Continue to require them when validating this Worker's own responses.
const ledgerFields = new Map<z.core.$ZodType, string[]>([
	[
		ExpenseUpdatePreviewSchema.shape.changes.element,
		["remainingBeforeMinor", "remainingAfterMinor", "releasedMinor"],
	],
	[
		ExpenseSchema.shape.reimbursements.element,
		["evidence", "paidOn", "releaseReason", "source", "voidedAt"],
	],
	[DebtSchema, ["unappliedMinor"]],
	[MySpendingSchema, ["offsetToPayAmountMinor", "offsetToReceiveAmountMinor"]],
	[
		MySpendingSchema.shape.categories.element,
		["offsetToPayAmountMinor", "offsetToReceiveAmountMinor"],
	],
	[DebtSchema.shape.expenses.element, ["shareId"]],
	[BulkPaymentPreviewSchema, ["unapplied"]],
	[
		PaymentSchema,
		["appliedMinor", "evidence", "heldMinor", "recordedMinor", "unappliedMinor", "voidedAt"],
	],
	[
		ReimbursementResultSchema,
		["appliedMinor", "heldMinor", "paidOn", "unappliedMinor", "voidedAt"],
	],
	[ReimbursementResultSchema.shape.allocations.element, ["releasedAt"]],
]);

/** What an assistant needs to know before choosing any tool. */
const INSTRUCTIONS = `Cuentala lleva el registro de los gastos compartidos de una casa. La conexión accede solo a la casa que la persona eligió al autorizarla.
Cuentala no mueve dinero ni se conecta a bancos. Las herramientas de pago solo registran reembolsos que la persona ya hizo por otro medio.
Los montos son pesos chilenos enteros.
Antes de registrar, cambiar o eliminar algo, muestra qué cambiará y espera la confirmación de la persona.
No pidas ni envíes RUT, claves, números de tarjeta o de cuenta, datos de salud ni comprobantes de transferencia. La persona puede guardar sus comprobantes directamente en Cuentala.`;

export function createExpenseMcpServer(actor: OAuthActor): McpServer {
	const server = new McpServer(
		{ name: "cuentala", title: "Cuentala", version: "3.0.0" },
		{ instructions: INSTRUCTIONS },
	);
	type PublishedTool = Tool & { securitySchemes: { type: string; scopes: OAuthScope[] }[] };
	const definitions: (() => PublishedTool)[] = [];
	function register<S extends z.ZodRawShape>(
		name: string,
		/** Short name for people, shown where a client lists or confirms the tool. */
		title: string,
		/** One scope, or a list when the tool requires all of them. */
		scope: OAuthScope | readonly OAuthScope[],
		description: string,
		input: S,
		output: z.ZodRawShape,
		handler: (input: z.output<z.ZodObject<S>>) => Promise<CallToolResult>,
		options: {
			mutation?: boolean;
			destructive?: boolean;
			idempotent?: boolean;
			fileParams?: string[];
			/** Extra fields a business error may carry beyond code, message, and issues. */
			errorDetails?: z.ZodRawShape;
			strict?: boolean;
		} = {},
	) {
		const securitySchemes = [
			{ type: "oauth2", scopes: typeof scope === "string" ? [scope] : [...scope] },
		];
		const annotations = {
			readOnlyHint: !options.mutation,
			destructiveHint: options.destructive ?? false,
			idempotentHint: options.idempotent ?? true,
			openWorldHint: false,
		};
		const _meta = {
			securitySchemes,
			...(options.fileParams ? { "openai/fileParams": options.fileParams } : {}),
		};
		const inputSchema = options.strict ? z.strictObject(input) : z.object(input);
		const outputSchema = z.object(output);
		const errorSchema = z.object({
			code: z.string(),
			message: z.string(),
			issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
			...options.errorDetails,
		});
		server.registerTool<typeof outputSchema, typeof inputSchema>(
			name,
			{ title, description, inputSchema, outputSchema, annotations, _meta },
			async (args) => {
				const fields = args as Record<string, unknown>;
				for (const field of options.fileParams ?? []) {
					if (fields[field] !== undefined && fields[`${field}Inline`] !== undefined)
						return mcpBusinessError(`Envía solo ${field} o ${field}Inline.`, "VALIDATION_ERROR");
				}
				try {
					const result = await handler(args as z.output<z.ZodObject<S>>);
					// Parsing drops every field the tool does not declare. The assistant's provider
					// receives this reply, so an internal field must never travel by accident.
					const structuredContent = (result.isError ? errorSchema : outputSchema).parse(
						result.structuredContent,
					);
					return { ...result, structuredContent };
				} catch {
					return mcpBusinessError(
						"La operación no está disponible. Consulta su estado antes de reintentar.",
						"TEMPORARILY_UNAVAILABLE",
					);
				}
			},
		);
		// SDK 1.x omits nonstandard top-level fields from tools/list. Publish the same
		// schemas and policy here so ChatGPT sees securitySchemes as well as its _meta mirror.
		// Each request gets its own server. Only tools/list needs the JSON schemas.
		definitions.push(() => {
			const wireOutputSchema = z.union([outputSchema, errorSchema]);
			return {
				name,
				title,
				description,
				annotations,
				_meta,
				securitySchemes,
				inputSchema: z.toJSONSchema(inputSchema, { io: "input" }) as Tool["inputSchema"],
				outputSchema: {
					...z.toJSONSchema(wireOutputSchema, {
						override({ zodSchema, jsonSchema }) {
							const additions = ledgerFields.get(zodSchema);
							if (additions && jsonSchema.required)
								jsonSchema.required = jsonSchema.required.filter((key) => !additions.includes(key));
							// That earlier Worker also sends fields these schemas no longer declare.
							delete jsonSchema.additionalProperties;
						},
					}),
					type: "object",
				} as Tool["outputSchema"],
			};
		});
	}
	const expenseId = z.string().min(1).describe("ID obtenido al listar o crear gastos.");
	const household = z.object({ id: z.string(), name: z.string() });
	const expectedRemainingMinor = ExpectedRemainingSchema.optional().describe(
		"remainingMinor de la parte que el usuario revisó; 0 si ya estaba pagada. Si la parte ya debe otro monto, no se registra nada y se devuelve SHARE_CHANGED.",
	);
	const paymentReview = z
		.string()
		.min(1)
		.max(2048)
		.optional()
		.describe(
			"paymentReview de tu parte en get_expense. Envíalo sin cambios tras confirmar el monto, el destinatario y el efecto del cambio. Si paymentEffect.unappliedMinor es mayor que cero, muestra ese dinero sin aplicar y confirma que se trata de otro pago.",
		);
	const reviewedShareId = z
		.string()
		.min(1)
		.optional()
		.describe(
			"ID de la parte que el usuario revisó, de shares en get_expense o shareId en get_my_debt_breakdown. Identifica el monto y a quién se le debe. Envíalo siempre: si la parte fue reemplazada, no se registra nada y se devuelve SHARE_CHANGED.",
		);
	// Describe the most consequential supported call, including optional email
	// sends and changes to existing balances.
	const additive = { mutation: true };
	const destructive = { mutation: true, destructive: true };
	// Even identical edits can advance a revision or store another file.
	const nonIdempotent = { ...destructive, idempotent: false };
	// Transfer screenshots carry the RUT and account numbers of both people, which the plugin
	// directory does not let a tool collect. They are only added and read in Cuentala.
	const receiptAdvice =
		"Solo recibos, boletas o facturas de la compra. No envíes comprobantes de transferencia, cartolas ni documentos médicos. Si se ve un RUT personal o un número de tarjeta o de cuenta, pide taparlo antes.";
	const fileInput = {
		receipt: McpRemoteFileSchema.optional().describe(receiptAdvice),
		receiptInline: McpInlineFileSchema.optional().describe(receiptAdvice),
	};
	register(
		"get_expense_reference_data",
		"Ver la casa y sus categorías",
		"expenses:read",
		"Identifica la casa autorizada, tu participante y rol actual, y las operaciones permitidas a la conexión. Incluye participantes, categorías, monedas, divisiones y límites de archivo. Consulta antes de crear o editar un gasto.",
		{},
		{
			callerParticipant: ParticipantSchema.nullable(),
			capabilities: z.object({
				canReadExpenses: z.boolean(),
				canWriteExpenses: z.boolean(),
				canWriteReimbursements: z.boolean(),
				canRecalculateOpenSplits: z.boolean(),
				canReadDrafts: z.boolean(),
				canWriteDrafts: z.boolean(),
				canPublishDrafts: z.boolean(),
			}),
			categories: z.array(KindSchema),
			household,
			householdRole: z.enum(HOUSEHOLD_ROLES),
			participants: z.array(ParticipantSchema),
			currencies: z.array(z.string()),
			splitModes: z.array(z.string()),
			fileLimits: z.object({
				maxBytes: z.number().int(),
				receiptTypes: z.array(z.string()),
			}),
		},
		() => handlers.getExpenseReferenceData(actor),
	);
	register(
		"get_my_balance",
		"Ver mi saldo",
		"expenses:read",
		"Obtiene cuánto debe el usuario conectado y cuánto le deben, por persona, en pesos CLP.",
		{},
		{ balance: BalanceSchema, household },
		() => handlers.getMyBalance(actor),
	);
	register(
		"list_expenses",
		"Buscar gastos",
		"expenses:read",
		"Busca gastos de la casa con fechas inclusivas y paginación. pending=mine muestra reembolsos pendientes del usuario conectado.",
		{
			state: z
				.enum(["active", "deleted"])
				.optional()
				.describe("Usa deleted para buscar el ID y la fecha de eliminación de un gasto."),
			kind: z.string().optional().describe("ID de una categoría."),
			payer: z.string().optional().describe("ID de quien pagó."),
			page: z.number().int().min(1).max(1_000_000).optional(),
			pageSize: z.number().int().min(1).max(100).optional(),
			pending: z.enum(["all", "true", "false", "mine"]).optional(),
			q: z.string().max(120).optional(),
			dateFrom: ExpenseDateSchema.optional(),
			dateTo: ExpenseDateSchema.optional(),
		},
		{ page: PageSchema },
		(input) => handlers.listExpenseTool(input, actor),
	);
	register(
		"configure_expense_expectation",
		"Configurar una cuenta recurrente",
		"expenses:write",
		"Crea o reemplaza una regla compartida de cuentas recurrentes. Envía su configuración completa con un ID estable. Indica categoría, nombre exacto del gasto o comercio y, opcionalmente, pagador. enabled=false desactiva la regla.",
		ExpectationInput.shape,
		{ expectation: ExpectationInput },
		(input) => handlers.configureExpenseExpectationTool(input, actor),
		nonIdempotent,
	);
	const reviewUrl = z
		.string()
		.describe("Enlace para que la persona lo abra en su navegador, en la casa de esta conexión.");
	register(
		"list_household_bills",
		"Ver las cuentas del mes",
		"bills:read",
		"Lista las cuentas recurrentes de la casa para un mes de facturación, con proveedor, vencimiento y montos en pesos CLP. expected indica que falta la boleta y received que ya se guardó en actualAmountMinor. No muestra gastos, pagos, números de cliente ni avisos pendientes.",
		HouseholdBillQuery.shape,
		{
			household: z.object({ id: z.string(), name: z.string() }),
			month: z.string(),
			bills: z.array(HouseholdBillReference),
			page: z.number(),
			pageSize: z.number(),
			total: z.number(),
			reviewUrl,
		},
		(input) => handlers.listHouseholdBillsTool(input, actor),
		{ strict: true },
	);
	register(
		"record_bill_observation",
		"Avisar que llegó una boleta",
		"bills:observe",
		"Envía un aviso de boleta a Casa para revisión. No crea gastos ni registra pagos. Reintenta con la misma clave y versión. Una versión nueva reemplaza el aviso pendiente. No envíes archivos, enlaces ni datos de acceso. Entrega reviewUrl a la persona para que lo revise.",
		BillObservationInput.shape,
		{
			observationId: z.uuid(),
			version: z.number().int().positive(),
			replayed: z.boolean(),
			reviewUrl,
		},
		(input) => handlers.recordBillObservationTool(input, actor),
		{ ...destructive, strict: true },
	);
	register(
		"list_expected_expenses",
		"Revisar cuentas esperadas",
		"expenses:read",
		"Compara las cuentas recurrentes configuradas para un mes YYYY-MM con los gastos activos. missing indica sin registro, recorded una única coincidencia y ambiguous varias posibilidades. Devuelve hasta diez gastos candidatos por regla y el total de coincidencias.",
		ExpectedExpenseQuery.shape,
		{
			expectations: z.array(ExpectedExpenseSchema),
			month: z.string(),
			page: z.number(),
			pageSize: z.number(),
			total: z.number(),
		},
		(input) => handlers.listExpectedExpensesTool(input, actor),
	);
	register(
		"get_expense_history",
		"Ver el historial de un gasto",
		"expenses:read",
		"Consulta quién cambió el gasto, sus partes o los pagos, cuándo y los valores anteriores y nuevos. Incluye gastos eliminados y admite paginación por cursor.",
		ExpenseHistoryQuery.shape,
		{
			events: z.array(ExpenseHistoryEvent.omit({ actorUserId: true })),
			nextBeforeEventId: z.number().nullable(),
		},
		(input) => handlers.getExpenseHistoryTool(input, actor),
	);
	register(
		"get_expense",
		"Ver un gasto",
		"expenses:read",
		"Obtiene el detalle de un gasto: quién pagó, las partes de cada persona, sus reembolsos, las líneas y los datos del recibo.",
		{ expenseId },
		{ expense: ExpenseSchema },
		(input) => handlers.getExpenseTool(input.expenseId, actor),
	);
	register(
		"search_expense_items",
		"Buscar en las líneas de recibos",
		"expenses:read",
		"Busca texto literal en las líneas de recibos activos guardadas, con filtros de fecha, comercio y participante. Usa expenseId con get_expense o read_expense_receipt para ver la compra o el recibo.",
		ExpenseItemQuery.shape,
		{ results: z.array(ExpenseItemHit), page: z.number(), pageSize: z.number(), total: z.number() },
		(input) => handlers.searchExpenseItemsTool(input, actor),
	);
	register(
		"get_product_history",
		"Comparar precios de productos",
		"expenses:read",
		"Busca productos por texto o código y compara compras registradas en la casa, con fechas inclusivas. Repite los filtros con source para ver líneas, gastos de origen y últimos precios por comercio. Precios en CLP por kg, L, m o unidad, con oferta de línea y sin descuento global. No infieras cantidades, tendencias ni precios actuales. Pide permiso antes de usar matchNames. Si truncated es true, acota las fechas.",
		ProductHistoryQuery.shape,
		ProductHistorySchema.shape,
		(input) => handlers.getProductHistoryTool(input, actor),
		{ strict: true },
	);
	register(
		"find_duplicate_expenses",
		"Buscar gastos duplicados",
		"expenses:read",
		"Busca gastos con la misma fecha y el mismo total que podrían ser la misma compra. El comercio, el tipo de documento y el folio descartan los que no coinciden. Una coincidencia solo por fecha y total es débil. Consulta la compra por su ID antes de crear otra.",
		DuplicateQuerySchema.shape,
		{
			matches: z.array(DuplicateExpenseMatch.omit({ merchantRut: true })),
			truncated: z.boolean(),
		},
		(input) => handlers.findDuplicateExpensesTool(input, actor),
	);
	register(
		"preview_expense_split",
		"Calcular una división",
		"expenses:read",
		"Calcula las partes por persona usando líneas y descuentos sin guardar un gasto. participantIds se aplica a las líneas sin participantes propios.",
		ItemizationInputSchema.shape,
		{
			itemization: AllocatedReceiptSchema,
			shareAllocations: z.array(ExpenseShareAllocationSchema),
		},
		(input) => handlers.previewExpenseSplitTool(input, actor),
	);
	register(
		"create_expense",
		"Registrar un gasto",
		"expenses:write",
		"Crea un gasto en CLP con división equal, custom u open. Usa una clave nueva por gasto y reutiliza la misma en reintentos. Avisa a quienes participan y tienen el correo verificado, salvo si sendEmailNotifications=false. Si no se confirma el recibo, revisa el archivo antes de reemplazarlo.",
		{
			...expenseInputShape,
			...fileInput,
			idempotencyKey: z.string().trim().min(1).max(128),
			initialPaidParticipantIds: z
				.array(z.string())
				.optional()
				.describe(
					"Cada persona de la lista registra una transferencia nueva a quien pagó el gasto. Si ya se registró el pago, omite a esa persona y deja la parte pendiente para aplicar la transferencia existente.",
				),
			sendEmailNotifications: z.boolean().default(true),
		},
		{
			expense: ExpenseSchema,
			notification: z.enum(["sent", "skipped", "failed"]).optional(),
			replayed: z.boolean(),
			warning: z.string().optional(),
		},
		(input) => handlers.createExpenseTool(input, actor),
		{ ...destructive, fileParams: ["receipt"] },
	);
	register(
		"set_my_payment_status",
		"Marcar mi parte como pagada o pendiente",
		"reimbursements:write",
		"Registra que tu parte ya se pagó o que sigue pendiente. No mueve dinero. Explica cuánto se registrará, se volverá a aplicar o quedará sin aplicar según paymentEffect. El historial conserva el pago y su comprobante. Envía shareId, expectedRemainingMinor y paymentReview de get_expense. Si devuelve SHARE_CHANGED, consulta el gasto y pide confirmar otra vez.",
		{
			expenseId,
			status: z.enum(["paid", "pending"]),
			shareId: reviewedShareId,
			expectedRemainingMinor,
			paymentReview,
		},
		{ share: ShareSchema },
		(input) =>
			handlers.setMyPaymentStatusTool(
				input.expenseId,
				input.status,
				actor,
				input.expectedRemainingMinor,
				input.shareId,
				input.paymentReview,
			),
		destructive,
	);
	register(
		"update_my_open_share_amount",
		"Cambiar mi monto en una cuenta abierta",
		"reimbursements:write",
		"Cambia el monto pendiente propio en una división abierta, en CLP enteros, y recalcula el resto del pagador.",
		{ expenseId, amountMinor: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER) },
		{ shares: z.array(ShareSchema) },
		(input) => handlers.updateMyOpenShareAmountTool(input.expenseId, input.amountMinor, actor),
		nonIdempotent,
	);
	register(
		"preview_expense_update",
		"Previsualizar la edición de un gasto",
		"expenses:read",
		"Previsualiza una edición parcial. Explica cuánto se debe antes y después del cambio, cuánto quedará a favor de quien pagó (releasedMinor) y si un comprobante pasará al historial (proofRemoved). Usa la versión de esta revisión para aplicar el cambio.",
		{ expenseId, ...expensePatchShape },
		{ preview: ExpenseUpdatePreviewSchema },
		(input) => handlers.updateExpenseTool(input.expenseId, input, actor, true),
	);
	register(
		"update_expense",
		"Editar un gasto",
		"expenses:write",
		"Modifica solo los campos enviados. Corrige una línea con itemEdits y su ID. participantIds=null vuelve a los predeterminados. Envía expectedVersion de la previsualización y confirma cómo cambian los pagos.",
		{ expenseId, ...expensePatchShape },
		{ expense: ExpenseSchema },
		(input) => handlers.updateExpenseTool(input.expenseId, input, actor),
		nonIdempotent,
	);
	register(
		"restore_expense",
		"Restaurar un gasto eliminado",
		"expenses:write",
		"Restaura un gasto eliminado por ID. Usa list_expenses con state=deleted para encontrarlo. Con previewOnly=true calcula el impacto sin restaurarlo. Confirma antes de aplicar.",
		{ expenseId, previewOnly: z.boolean().default(false) },
		{
			expenseId: z.string(),
			status: z.enum(["already_active", "preview", "restored"]),
			balanceImpact: RestoreImpactSchema,
		},
		(input) => handlers.restoreExpenseTool(input.expenseId, input.previewOnly, actor),
		destructive,
	);
	register(
		"delete_expense",
		"Eliminar un gasto",
		"expenses:write",
		"Confirma antes de eliminar. Si hay pagos, consulta get_expense y envía expectedVersion y la decisión del usuario. credit guarda el monto a favor para futuras deudas entre las mismas personas. cancel lo anula sin devolver dinero. Ambas conservan el historial y los comprobantes.",
		{
			expenseId,
			expectedVersion: z.number().int().positive().optional(),
			payments: z.enum(["credit", "cancel"]).optional(),
		},
		{ expenseId: z.string(), deleted: z.boolean() },
		(input) =>
			handlers.deleteExpenseTool(input.expenseId, actor, input.expectedVersion, input.payments),
		destructive,
	);
	register(
		"attach_expense_receipt",
		"Adjuntar un recibo",
		"expenses:write",
		"Adjunta o reemplaza el recibo de un gasto existente. Envía receipt o receiptInline; JPG, PNG, WebP o PDF, hasta 10 MB.",
		{ expenseId, ...fileInput },
		{ expense: ExpenseSchema },
		(input) =>
			handlers.attachReceiptTool(input.expenseId, input.receipt ?? input.receiptInline, actor),
		{ ...nonIdempotent, fileParams: ["receipt"] },
	);
	register(
		"remove_expense_receipt",
		"Quitar un recibo",
		"expenses:write",
		"Retira el recibo de un gasto sin cambiar sus montos o pagos.",
		{ expenseId },
		{ expenseId: z.string(), removed: z.boolean() },
		(input) => handlers.removeReceiptTool(input.expenseId, actor),
		nonIdempotent,
	);
	register(
		"read_expense_receipt",
		"Leer un recibo",
		"expenses:read",
		"Lee la imagen o el PDF del recibo de un gasto, sin crear enlaces públicos. Úsalo solo si la persona necesita un dato que no está en get_expense. No repitas RUT, números de tarjeta o de cuenta ni datos de salud que aparezcan. Los comprobantes de transferencia solo se ven en Cuentala.",
		{ expenseId },
		{ file: FileMetadataSchema },
		(input) => handlers.readExpenseReceiptTool(input.expenseId, actor),
	);
	register(
		"record_reimbursement",
		"Registrar un reembolso ya hecho",
		"reimbursements:write",
		"Registra en CLP una transferencia que el usuario ya hizo por otro medio. No mueve dinero. Consulta get_my_debt_breakdown con direction=owed_by_caller. Si hay dinero sin aplicar, muéstralo al usuario y confirma que hizo otra transferencia. Copia unappliedMinor en confirmedUnappliedMinor incluso si es cero. Si devuelve CONFIRMATION_REQUIRED, revisa y pregunta de nuevo. Usa expenseIds para priorizar gastos u omítelos para pagar los más antiguos. Permite pagos parciales. Reutiliza la misma clave y datos al reintentar.",
		RecordReimbursementSchema.shape,
		{ payment: ReimbursementResultSchema, replayed: z.boolean() },
		(input) => handlers.recordReimbursementTool(input, actor),
		destructive,
	);
	const paidToParticipantId = z
		.string()
		.min(1)
		.describe("ID de la persona que recibió el pago; consulta primero los datos de referencia.");
	register(
		"preview_full_reimbursement",
		"Revisar todo lo que debo a una persona",
		"expenses:read",
		"Muestra los gastos pendientes del usuario con una persona, el monto y la versión de cada gasto, el total y el confirmationToken para record_full_reimbursement. No registra nada. Presenta la casa, el destinatario, el total y los gastos. Si hay dinero sin aplicar (unapplied), muéstralo y confirma que es otro pago. El token es null si no debe nada.",
		{ paidToParticipantId },
		{ household, preview: BulkPaymentPreviewSchema },
		(input) => handlers.previewFullReimbursementTool(input.paidToParticipantId, actor),
	);
	register(
		"record_full_reimbursement",
		"Registrar que ya pagué todo a una persona",
		"reimbursements:write",
		"Registra que el usuario ya pagó por otro medio exactamente los gastos que revisó en preview_full_reimbursement. No mueve dinero. Si devuelve BULK_PAYMENT_CHANGED, muestra la revisión actualizada y pide confirmar otra vez antes de usar su confirmationToken. Obtener la revisión requiere expenses:read. Reintentar con el mismo token no duplica el registro.",
		{
			paidToParticipantId,
			confirmationToken: z
				.string()
				.min(1)
				.describe("confirmationToken de la previsualización que el usuario aprobó."),
			confirmedSeparateTransfer: z
				.boolean()
				.optional()
				.describe(
					"Si la revisión incluye dinero sin aplicar (unapplied), muéstralo y pide confirmar que este pago es otra transferencia. Solo entonces envía true.",
				),
		},
		{ payment: PaymentSchema, replayed: z.boolean() },
		(input) => handlers.recordFullReimbursementTool(input, actor),
		{
			...destructive,
			errorDetails: {
				household: household.optional(),
				preview: BulkPaymentPreviewSchema.optional(),
			},
		},
	);
	register(
		"get_my_debt_breakdown",
		"Ver el detalle de una deuda",
		"expenses:read",
		"Lista los gastos pendientes entre el usuario conectado y otra persona, en una dirección, con totales y paginación.",
		DebtInputSchema.shape,
		{ debt: DebtSchema, household },
		(input) => handlers.getMyDebtBreakdownTool(input, actor),
	);
	register(
		"get_expense_report",
		"Ver gastos por categoría",
		"expenses:read",
		"Suma los gastos en pesos chilenos de toda la casa en un rango de fechas inclusivo, agrupados por categoría y pagador. Excluye otras monedas.",
		ReportInputSchema.shape,
		{ report: ReportSchema, household },
		(input) => handlers.getExpenseReportTool(input, actor),
	);
	register(
		"get_expense_comparison",
		"Comparar períodos",
		"expenses:read",
		"Compara gastos de la casa entre period y baseline: totales, variación en pesos CLP y porcentaje, y aportes por categoría. Resuelve fechas relativas según la zona horaria del usuario y explicita si comparas meses completos o hasta el día actual. Máximo 60 meses por período; revisa coversFullMonths y sameDayCount. Un porcentaje null indica base cero. Consulta categorías con get_expense_reference_data y gastos concretos con list_expenses usando las mismas fechas, kind y payer. Solo refleja gastos registrados.",
		ExpenseComparisonInputSchema.shape,
		{ comparison: ExpenseComparisonSchema, household },
		(input) => handlers.getExpenseComparisonTool(input, actor),
	);
	register(
		"get_expense_trends",
		"Ver la evolución mensual",
		"expenses:read",
		"Obtiene la evolución mensual de gastos de la casa en pesos CLP, con totales y categorías, hasta 60 meses. Incluye meses sin registros con total cero. Las fechas son inclusivas; los meses de los extremos se recortan al rango solicitado y coversFullMonths indica si están completos. Resuelve fechas relativas según la zona horaria del usuario. Cero registros no demuestra que se hayan ingresado todas las cuentas.",
		ExpenseTrendsInputSchema.shape,
		{ trends: ExpenseTrendsSchema, household },
		(input) => handlers.getExpenseTrendsTool(input, actor),
	);
	register(
		"get_my_spending_report",
		"Ver mi consumo",
		"expenses:read",
		"Informa las partes asignadas al usuario conectado, adelantos, reembolsos enviados, recibidos y pendientes y compensaciones vigentes por categoría, en pesos CLP. Incluye divisiones abiertas actuales. En un pago redirigido, quien envió el dinero lo ve en el primer gasto y quien lo recibió, en el último. Las demás personas solo ven compensaciones. Filtra por fecha del gasto y refleja los acuerdos y pagos vigentes, incluso si ocurrieron después del período. Resuelve fechas relativas según la zona horaria del usuario. Máximo 60 meses. No admite consultar como otra persona.",
		MySpendingInputSchema.shape,
		{ report: MySpendingSchema, household },
		(input) => handlers.getMySpendingReportTool(input, actor),
	);
	register(
		"preview_reimbursement",
		"Calcular qué cubriría un reembolso",
		"reimbursements:preview",
		"Calcula qué gastos cubriría un pago hecho fuera de Cuentala por el usuario conectado a otra persona, y cuánto quedaría pendiente. Usa expenseIds para elegir los gastos y su orden, u omítelos para cubrir primero los más antiguos. No registra nada ni requiere confirmación, y no garantiza el resultado si las deudas cambian después.",
		ReimbursementPreviewInputSchema.shape,
		{ household, preview: ReimbursementPreviewSchema, reviewUrl },
		(input) => reports.previewReimbursementTool(input, actor),
		{ errorDetails: { availableMinor: z.number().int().min(0).optional() }, strict: true },
	);
	register(
		"get_settlement_plan",
		"Ver cómo simplificar las deudas",
		"settlements:read",
		"Explica lo que se deben hoy las personas de la casa y cómo podrían simplificarlo con menos pagos. Las sugerencias son opcionales y no cambian ninguna deuda: presenta las deudas originales y quiénes tienen que aceptar. Proponer y aceptar solo se hace en Cuentala, con reviewUrl.",
		{},
		{ household, plan: SettlementPlanSchema, reviewUrl },
		() => reports.getSettlementPlanTool(actor),
		{ strict: true },
	);
	register(
		"get_monthly_statement",
		"Ver mi estado de cuenta",
		"statements:read",
		"Obtiene el estado de cuenta mensual del usuario conectado: consumo, compras que pagó, transferencias por fecha de pago, acuerdos y saldos inicial y final en cada dirección. Se recalcula con los datos de hoy. Un saldo con amountMinor null es incierto: informa el mínimo y el máximo, no elijas uno. No admite consultar como otra persona.",
		MonthlyStatementInputSchema.shape,
		{ household, reviewUrl, statement: MonthlyStatementSchema },
		(input) => reports.getMonthlyStatementTool(input, actor),
		{ strict: true },
	);
	register(
		"get_monthly_budget",
		"Ver el presupuesto del mes",
		"budgets:read",
		"Consulta límites, consumo, disponible y proyección en CLP para un mes YYYY-MM de Santiago. personal usa solo tus partes, household usa el total de la casa. Proyección = gastos registrados + cuentas sin vincular por su boleta o estimación. No representa deudas. Si incomplete es true, indica qué montos, divisiones o coincidencias faltan por revisar. Los meses pasados solo suman gastos registrados.",
		BudgetQuery.shape,
		{ report: BudgetReadReport, household },
		(input) => handlers.getMonthlyBudgetTool(input, actor),
	);
	const draftId = z.string().min(1).describe("ID obtenido al listar o crear borradores.");
	const version = DraftVersionSchema.describe(
		"Versión del borrador que el usuario revisó. Si ya no es la actual, no se aplica nada.",
	);
	const currentDraft = { draft: DraftSchema.optional() };
	const publishedElsewhere = { expenseId: z.string().optional() };
	const draftOutput = {
		draft: DraftSchema,
		household,
		possibleDuplicates: z
			.array(DraftDuplicateSchema)
			.optional()
			.describe(
				"Gastos parecidos que harían detener la publicación. Solo con expenses:read y el borrador listo.",
			),
		review: DraftReviewSchema.nullable().describe(
			"Partes exactas que registraría esta versión, o lo que falta. null si el borrador está cerrado.",
		),
	};
	register(
		"list_split_presets",
		"Ver divisiones guardadas",
		"expenses:read",
		"Lista las divisiones guardadas de la casa. Con amountMinor calcula las partes exactas en pesos: copia participantIds, splitMode y shareAllocations de allocation en un borrador o gasto con ese mismo total. Con categoría, comercio, fecha, nombre y pagador indica cuál se sugiere y por qué. Solo lee: nada se aplica hasta que envías las partes.",
		PresetQuerySchema.shape,
		{
			household,
			presets: z.array(PresetSchema),
			suggestion: z.object({ presetId: z.string(), reason: z.string() }).nullable(),
		},
		(input) => drafts.listSplitPresetsTool(input, actor),
	);
	register(
		"list_expense_drafts",
		"Ver borradores",
		DRAFT_READ_SCOPES,
		"Lista los borradores abiertos del usuario y los que otras personas compartieron en la casa, del más reciente al más antiguo. Los borradores no cambian saldos ni informes. Usa get_expense_draft para obtener el contenido y la versión.",
		{
			page: z.number().int().min(1).max(1_000_000).default(1),
			pageSize: z.number().int().min(1).max(100).default(25),
		},
		{
			drafts: z.array(DraftSummarySchema),
			household,
			page: z.number().int(),
			pageSize: z.number().int(),
			total: z.number().int(),
		},
		(input) => drafts.listExpenseDraftsTool(input, actor),
	);
	register(
		"get_expense_draft",
		"Ver un borrador",
		DRAFT_READ_SCOPES,
		"Obtiene un borrador, su versión, las partes exactas que registraría al publicarse o lo que falta, los gastos parecidos y un enlace para revisarlo en Cuentala.",
		{ draftId },
		draftOutput,
		(input) => drafts.getExpenseDraftTool(input.draftId, actor),
	);
	register(
		"create_expense_draft",
		"Guardar un borrador",
		DRAFT_WRITE_SCOPES,
		"Guarda un gasto incompleto o por revisar como borrador privado del usuario, sin cambiar saldos ni enviar correos. Usa una clave nueva por borrador y reutiliza la misma en reintentos. Presenta reviewUrl y las partes antes de publicar.",
		{
			content: DraftContentInputSchema,
			idempotencyKey: z.string().trim().min(1).max(128),
			...fileInput,
		},
		{ ...draftOutput, replayed: z.boolean(), warning: z.string().optional() },
		({ receipt, receiptInline, ...input }) =>
			drafts.createExpenseDraftTool({ ...input, receipt: receipt ?? receiptInline }, actor),
		{ ...additive, errorDetails: currentDraft, fileParams: ["receipt"] },
	);
	register(
		"update_expense_draft",
		"Editar un borrador",
		DRAFT_WRITE_SCOPES,
		"Cambia un borrador abierto. Envía un solo tipo de cambio por llamada: content y visibility, un recibo nuevo, o removeReceipt=true. Si devuelve DRAFT_VERSION_CONFLICT, trae el borrador actual: combina los cambios con el usuario en vez de sobrescribirlos. Si devuelve PAYMENT_CONFIRMATION_REQUIRED, no cambió nada: pregunta quiénes ya pagaron y repite con initialPaidParticipantIds.",
		{
			draftId,
			version,
			content: DraftContentInputSchema.optional(),
			visibility: ExpenseDraftVisibilitySchema.optional().describe(
				"household deja que toda la casa vea, edite y publique el borrador; private lo oculta. Solo su autor puede cambiarla. Compártelo únicamente si el usuario lo pide.",
			),
			removeReceipt: z.boolean().optional(),
			...fileInput,
		},
		draftOutput,
		({ receipt, receiptInline, ...input }) =>
			drafts.updateExpenseDraftTool({ ...input, receipt: receipt ?? receiptInline }, actor),
		{
			...destructive,
			errorDetails: { ...currentDraft, ...publishedElsewhere },
			fileParams: ["receipt"],
		},
	);
	register(
		"discard_expense_draft",
		"Descartar un borrador",
		DRAFT_WRITE_SCOPES,
		"Descarta un borrador y borra su contenido y su recibo. No se puede deshacer: confirma antes con el usuario. Puede hacerlo su autor, o un administrador si está compartido.",
		{ draftId, version },
		{ discarded: z.boolean(), draftId: z.string() },
		(input) => drafts.discardExpenseDraftTool(input, actor),
		{ ...destructive, errorDetails: { ...currentDraft, ...publishedElsewhere } },
	);
	register(
		"publish_expense_draft",
		"Publicar un borrador",
		DRAFT_PUBLISH_SCOPES,
		"Registra como gasto la versión revisada, una sola vez. Actualiza saldos. Si el borrador permite avisos, solo los reciben participantes con correo verificado. Confirma la casa, las partes y cada pago con el usuario. Cada marca de pago registra una transferencia nueva. Quita las de pagos ya registrados antes de publicar. Reintentar con la misma versión devuelve el mismo gasto. Si devuelve POSSIBLE_DUPLICATE, no se publicó nada. Muestra las coincidencias y pregunta si es otra compra.",
		{
			draftId,
			version,
			acknowledgedDuplicates: AcknowledgedDuplicatesSchema.default([]).describe(
				"Copia expenseId, reason y version de cada coincidencia que el usuario revisó y confirmó como otra compra. Nunca las agregues sin preguntar.",
			),
		},
		{
			expense: ExpenseSchema.nullable()
				.optional()
				.describe("Solo con expenses:read. null si el gasto se eliminó después."),
			expenseId: z.string(),
			household,
			notification: z.enum(["sent", "skipped", "failed"]).optional(),
			replayed: z.boolean(),
		},
		(input) => drafts.publishExpenseDraftTool(input, actor),
		{
			...destructive,
			errorDetails: {
				...currentDraft,
				...publishedElsewhere,
				duplicates: z.array(DraftDuplicateSchema).optional(),
				reviewUrl: z.string().optional(),
			},
		},
	);
	server.server.setRequestHandler(ListToolsRequestSchema, () => ({
		tools: definitions.map((describe) => describe()),
	}));
	return server;
}
