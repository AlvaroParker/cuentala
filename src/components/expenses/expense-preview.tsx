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
		(parts.length > 0 || !!fields.receiptTotals?.sharesComplete) &&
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
	const debts = others.map(({ participantId: id, name, amountMinor: share }) => {
		const me = viewerId === id;
		const recorded = expense?.shares.find((s) => s.participant.id === id);
		const paid =
			initialPaidParticipantIds.includes(id) || (!revised && recorded?.status === "paid");
		const covered = recorded?.reimbursedMinor || recorded?.settledMinor;
		const amount =
			!revised && !paid && covered
				? (recorded.remainingMinor ?? Math.max(0, share - covered))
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
		return { id, name, me, paid, amount, label, share, recorded };
	});

	function phoneSummary() {
		if (revised) return "Al revisar verás cómo quedan los pagos.";
		const owing = debts.filter(({ paid, amount }) => !paid && amount > 0);
		if (!owing.length) return "Nadie queda debiendo";
		const own = owing.find(({ me }) => me);
		const total = owing.reduce((sum, debt) => sum + debt.amount, 0);
		const label = mine
			? owing.length === 1
				? `${owing[0].name} te debe`
				: "Te deben"
			: own
				? `Le debes a ${payer}`
				: `Le deben a ${payer}`;
		return (
			<>
				<span>{label}</span>
				<strong
					className={cn("ml-auto tabular-nums", mine ? "text-positive" : own && "text-danger")}
				>
					{formatMoney(own?.amount ?? total)}
				</strong>
			</>
		);
	}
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
			{/* Reserve the same slot for a debt or a difference, including when enlarged text wraps. */}
			<div className="@container grid min-w-0 content-center gap-2 md:min-h-[72px] md:gap-5 max-md:[&>p]:h-6 max-md:[&>p]:min-h-min max-md:@max-[14rem]:[&>p]:h-12">
				{(!problem || partial) && !open && (
					<SplitBar
						parts={parts}
						label={problem ? "Reparto incompleto" : "Reparto"}
						className="[scrollbar-width:thin] flex-nowrap overflow-x-auto overscroll-x-contain [&>li]:min-w-min [&>li>span>span]:w-0 [&>li>span>span]:min-w-full [&>li>span>span]:truncate [&>li>span>strong]:whitespace-nowrap max-md:[@media(height<500px)]:hidden"
					/>
				)}
				{problem ? (
					<p
						className={cn(
							"flex items-center gap-2 text-[.9375rem] leading-6 md:items-start md:leading-[1.4]",
							waiting ? "text-ink-muted" : "text-danger font-semibold",
						)}
					>
						{!waiting && <TriangleAlert aria-hidden size={18} className="shrink-0 md:mt-0.5" />}
						{problem}
					</p>
				) : open ? (
					<p className="border-control font-semibold md:rounded-xl md:border md:border-dashed md:p-[18px]">
						Por definir entre {new Intl.ListFormat("es-CL").format(parts.map((p) => p.name))}
					</p>
				) : (
					<p className="flex flex-wrap items-center justify-between gap-x-2 text-[.9375rem] leading-6 md:hidden">
						{phoneSummary()}
					</p>
				)}
			</div>
			{!problem && (
				<div className="divide-line hidden divide-y md:block">
					{open ? (
						<div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3">
							<span>{mine ? "Pagaste" : `${payer} pagó`}</span>
							<strong>{formatMoney(amountMinor)}</strong>
						</div>
					) : (
						debts.map(({ id, me, recorded, share, amount, label, paid }) => (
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
						))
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
