import { TriangleAlert } from "lucide-react";
import type { ExpenseFieldState } from "@/components/expenses/expense-fields";
import { SplitBar } from "@/components/ui/split-bar";
import type { ExpenseDetail } from "@/lib/types/expense";
import { cn } from "@/lib/util/cn";
import { formatMoney } from "@/lib/util/format";
import { itemizationProblem } from "@/lib/util/receipt-lines";

export function allocationMessage(
	fields: ExpenseFieldState,
	missing: boolean,
	unconfirmed: boolean,
) {
	const {
		amountMinor,
		allocatedTotal,
		hasAmountErrors,
		receiptTotals,
		itemization,
		participantIds,
	} = fields;
	if (hasAmountErrors || !Number.isSafeInteger(allocatedTotal))
		return "Revisa los montos antes de continuar.";
	if (unconfirmed) return "Revisa y confirma los montos propuestos.";
	if (missing) return "Completa los montos en blanco. Si alguien no paga, escribe 0.";
	if (!amountMinor) return "Escribe el monto y te mostramos cuánto le toca a cada persona.";
	if (!participantIds.length) return "Selecciona al menos una persona.";
	if (receiptTotals && itemization) {
		if (receiptTotals.discountExceedsProducts)
			return "El descuento supera el precio de los productos.";
		if (receiptTotals.exceedsLimit) return "La suma de la boleta es demasiado grande.";
		const problem = itemizationProblem(itemization);
		if (problem) return "Completa las líneas pendientes de la boleta.";
		if (!receiptTotals.sharesComplete)
			return "Completa los precios y elige quién comparte cada producto.";
	}
	const difference =
		amountMinor - (receiptTotals ? Number(receiptTotals.sumMinor) : allocatedTotal);
	if (difference < 0) return `Excede por ${formatMoney(-difference)}`;
	if (difference > 0)
		return `${difference === 1 ? "Falta" : "Faltan"} ${formatMoney(difference)} por repartir`;
	return "";
}

export function ExpensePreview({
	fields,
	viewerId,
	message,
	expense,
}: {
	fields: ExpenseFieldState;
	viewerId?: string;
	message: string;
	expense?: ExpenseDetail;
}) {
	const {
		participants,
		payerId,
		amountMinor,
		resolvedShareAmounts,
		initialPaidParticipantIds,
		itemization,
		splitMode,
	} = fields;
	const parts = participants
		.filter((p) => Object.hasOwn(resolvedShareAmounts, p.id))
		.map(({ id, name }) => ({
			participantId: id,
			name,
			amountMinor: resolvedShareAmounts[id],
			previousAmountMinor: itemization
				? expense?.shares.find((share) => share.participant.id === id)?.shareAmountMinor
				: undefined,
		}));
	const payer = fields.names.get(payerId);
	const mine = payerId === viewerId;
	const open = !itemization && splitMode === "open";
	const waiting = !amountMinor && !fields.amountInvalid;
	const problem = message || (!payer ? "Elige quién pagó." : "");
	const others = parts.filter((p) => p.participantId !== payerId);
	// Reserve the title, bar and debt rows even while a typed amount cannot be read.
	const rowCount = open ? 1 : fields.selectedParticipants.filter((p) => p.id !== payerId).length;
	const partial =
		(fields.manualAllocationInvalid ||
			!!fields.receiptTotals?.sharesComplete ||
			(!payer && !message)) &&
		!fields.hasAmountErrors &&
		amountMinor > 0 &&
		(fields.allocatedTotal > 0 || !!fields.receiptTotals?.sharesComplete) &&
		Number.isSafeInteger(fields.allocatedTotal);
	// Existing payments can be reassigned on correction. Only the server review knows the new debt.
	const priorPayments = expense?.shares.some(
		(s) =>
			s.participant.id !== expense.payer.id &&
			(s.reimbursedMinor || s.status === "paid" || s.settledMinor),
	);
	const revised =
		expense &&
		priorPayments &&
		(expense.payer.id !== payerId ||
			expense.shares.length !== parts.length ||
			parts.some(
				(p) =>
					expense.shares.find((s) => s.participant.id === p.participantId)?.shareAmountMinor !==
					p.amountMinor,
			));
	return (
		<div
			className="grid min-w-0 content-start gap-5 [overflow-wrap:anywhere] md:min-h-[var(--preview-min)]"
			style={
				{
					"--preview-min": `${122 + (rowCount ? 20 + 48 * rowCount : 0)}px`,
				} as React.CSSProperties
			}
			aria-live="polite"
			aria-atomic="true"
		>
			<div className="hidden flex-wrap items-center justify-between gap-x-3 md:flex">
				<h2 className="font-display text-[1.75rem] leading-[1.08]">Así queda</h2>
				<strong className="text-lg tabular-nums">{formatMoney(amountMinor)}</strong>
			</div>
			<div className="grid min-h-[58px] min-w-0 content-center gap-5 md:min-h-[72px]">
				{(!problem || partial) && !open && (
					<SplitBar
						parts={parts}
						label={problem ? "Reparto incompleto" : "Reparto"}
						className={cn(
							"[scrollbar-width:thin] flex-nowrap overflow-x-auto overscroll-x-contain [&>li]:min-w-min [&>li>span>span]:w-0 [&>li>span>span]:min-w-full [&>li>span>span]:truncate [&>li>span>strong]:whitespace-nowrap",
							problem && (!itemization || !expense) && "hidden md:flex",
						)}
					/>
				)}
				{problem ? (
					<p
						className={cn(
							"flex items-start gap-2 text-[.9375rem] leading-[1.4]",
							waiting ? "text-ink-muted" : "text-danger font-semibold",
						)}
					>
						{!waiting && <TriangleAlert aria-hidden size={18} className="mt-0.5" />}
						{problem}
					</p>
				) : open ? (
					<p className="border-control font-semibold md:rounded-xl md:border md:border-dashed md:p-[18px]">
						Por definir entre {new Intl.ListFormat("es-CL").format(parts.map((p) => p.name))}
					</p>
				) : null}
			</div>
			{!problem && (
				<div className="divide-line hidden divide-y md:block">
					{open ? (
						<div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3">
							<span>{mine ? "Pagaste" : `${payer} pagó`}</span>
							<strong>{formatMoney(amountMinor)}</strong>
						</div>
					) : (
						others.map(({ participantId: id, name, amountMinor: share }) => {
							const me = viewerId === id;
							const recorded = expense?.shares.find((s) => s.participant.id === id);
							const paid =
								initialPaidParticipantIds.includes(id) || (!revised && recorded?.status === "paid");
							const amount = revised
								? share
								: (recorded?.reimbursedMinor || recorded?.settledMinor) && !paid
									? (recorded.remainingMinor ?? share)
									: share;
							const label =
								revised || !amount || recorded?.settledMinor
									? `Parte de ${name}`
									: paid
										? mine
											? `${name} ya te pagó`
											: me
												? `Ya le pagaste a ${payer}`
												: `${name} ya le pagó a ${payer}`
										: mine
											? `${name} te debe`
											: me
												? `Le debes a ${payer}`
												: `${name} le debe a ${payer}`;
							return (
								<div
									key={id}
									className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 py-2"
								>
									<span>{label}</span>
									<strong
										className={cn(
											"ml-auto tabular-nums",
											!revised &&
												!paid &&
												amount > 0 &&
												(mine ? "text-positive" : me && "text-danger"),
										)}
									>
										{formatMoney(recorded?.settledMinor ? share : amount)}
									</strong>
								</div>
							);
						})
					)}
					{revised && (
						<p className="text-ink-muted pt-3 text-sm">
							Al revisar verás cómo quedan los pagos ya registrados.
						</p>
					)}
				</div>
			)}
		</div>
	);
}
