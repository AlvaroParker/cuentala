import { Avatar } from "@/components/ui/avatar";
import { shortDate } from "@/components/payments/short-date";
import { IconDisc } from "@/components/ui/list-row";
import { HeroAmount } from "@/components/ui/panel";
import type { ExpenseShare, ExpenseSummary } from "@/lib/types/expense";
import { santiagoDate } from "@/lib/util/calendar";
import { formatDateTime, formatMoney } from "@/lib/util/format";
import { expenseKindIcon } from "./expense-kind-icon";

type Person = Pick<ExpenseSummary["payer"], "id" | "name">;
type Share = Pick<
	ExpenseShare,
	| "id"
	| "status"
	| "shareAmountMinor"
	| "remainingMinor"
	| "reimbursedMinor"
	| "settledMinor"
	| "paidAt"
	| "paidToParticipantId"
> & { participant: Person };
export type ExpensePreview = Pick<
	ExpenseSummary,
	| "id"
	| "name"
	| "kind"
	| "hasReceipt"
	| "itemized"
	| "amountMinor"
	| "currency"
	| "expenseDate"
	| "splitMode"
	| "deletedAt"
> & { shares: Share[]; payer: Person; reusePayment?: boolean };

/** Keep proof identifiers, payment reviews and private audit fields off the list client. */
export function expensePreview(
	expense: ExpenseSummary,
	names: ReadonlyMap<string, string>,
	viewer: string,
): ExpensePreview {
	const person = ({ id, name }: Person) => ({ id, name: names.get(id) ?? name });
	return {
		id: expense.id,
		name: expense.name,
		kind: expense.kind,
		payer: person(expense.payer),
		amountMinor: expense.amountMinor,
		currency: expense.currency,
		expenseDate: expense.expenseDate,
		hasReceipt: expense.hasReceipt,
		itemized: expense.itemized,
		splitMode: expense.splitMode,
		reusePayment: expense.shares.some(
			(share) => share.participant.id === viewer && share.paymentEffect?.kind === "reuse",
		),
		shares: expense.shares.map((share) => ({
			id: share.id,
			participant: person(share.participant),
			shareAmountMinor: share.shareAmountMinor,
			status: share.status,
			paidToParticipantId: share.paidToParticipantId,
			remainingMinor: share.remainingMinor,
			reimbursedMinor: share.reimbursedMinor,
			settledMinor: share.settledMinor,
			paidAt: share.paidAt,
		})),
	};
}

export function remainingMinor(share: Share) {
	return share.status === "pending" ? (share.remainingMinor ?? share.shareAmountMinor) : 0;
}

export function expenseBalance(expense: ExpensePreview, viewer?: string | null) {
	const mine = expense.shares.find((s) => s.participant.id === viewer);
	const amount = mine && remainingMinor(mine);
	if (amount)
		return {
			label: `Debes ${formatMoney(amount, expense.currency)}`,
			color: "text-danger-strong",
			owes: true,
		};
	const pending = expense.shares.filter(
		(s) => s.paidToParticipantId === expense.payer.id && remainingMinor(s) > 0,
	);
	if (viewer === expense.payer.id && pending.length) {
		const due = pending.reduce((sum, s) => sum + remainingMinor(s), 0);
		return { label: `Te deben ${formatMoney(due, expense.currency)}`, color: "text-positive" };
	}
	if (expense.splitMode === "open" && !mine)
		return { label: "Cuenta abierta", color: "text-pending" };
	if (mine && !mine.shareAmountMinor)
		return { label: "Sin monto asignado", color: "text-ink-muted" };
	if (!mine && viewer !== expense.payer.id && pending.length)
		return {
			label: `${pending.length} pendiente${pending.length === 1 ? "" : "s"}`,
			color: "text-pending",
		};
	return { label: mine?.settledMinor ? "Tu parte saldada" : "Al día", color: "text-ink-muted" };
}

export function expenseMeta(expense: ExpensePreview, viewer?: string | null) {
	return `${shortDate(expense.expenseDate)} · ${expense.payer.id === viewer ? "Pagaste tú" : "Pagó " + expense.payer.name}`;
}

export function splitLabel(mode: ExpenseSummary["splitMode"], itemized = false) {
	if (itemized) return "Por productos";
	return mode === "open"
		? "Cuenta abierta"
		: mode === "custom"
			? "Montos distintos"
			: "Partes iguales";
}

export function splitParts(shares: Share[]) {
	return shares.map(({ participant, shareAmountMinor }) => ({
		participantId: participant.id,
		name: participant.name,
		amountMinor: shareAmountMinor,
	}));
}

export function ExpenseHeading({
	expense,
	viewer,
	compact = false,
}: {
	expense: ExpensePreview;
	viewer: string;
	compact?: boolean;
}) {
	const status = expenseBalance(expense, viewer);
	const amount = formatMoney(expense.amountMinor, expense.currency);
	const Title = compact ? "h2" : "h1";
	return (
		<>
			<div className="flex items-start gap-3.5">
				<IconDisc icon={expenseKindIcon(expense.kind.iconKey)} size={48} tone="blush" />
				<div className="min-w-0">
					<Title
						className={
							compact
								? "font-display text-[1.875rem] leading-[1.08]"
								: "font-display text-[2.125rem] leading-[1.08]"
						}
					>
						{expense.name}
					</Title>
					<p className={`text-ink-muted text-[.9375rem] leading-[1.35] ${compact ? "mt-1" : ""}`}>
						{expenseMeta(expense, viewer)}
						{!compact && ` · ${expense.kind.name}`}
					</p>
				</div>
			</div>
			<div
				className={`flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 ${compact ? "my-[21px]" : "my-[18px]"}`}
			>
				{/* The amount sizes its text against its own container. Give it a basis before
				    flex layout decides whether the balance fits on the same line. */}
				<HeroAmount
					className="grow text-[2.875rem] leading-none md:text-[2.875rem]"
					style={{ flexBasis: `${amount.length}ch` }}
				>
					{amount}
				</HeroAmount>
				{!expense.deletedAt && <strong className={status.color}>{status.label}</strong>}
			</div>
		</>
	);
}

export function PersonShare({
	share,
	viewer,
	currency,
	compact = false,
	children,
}: {
	share: Share;
	viewer: string;
	currency: string;
	compact?: boolean;
	children?: React.ReactNode;
}) {
	const { participant, status, paidAt, settledMinor, shareAmountMinor } = share;
	const statusColor =
		(compact && status === "paid") || !shareAmountMinor || status === "settled"
			? "text-ink-muted"
			: status === "pending"
				? "text-pending"
				: "text-positive";
	const state =
		status === "settled" ? (
			"Pagó la cuenta"
		) : !shareAmountMinor ? (
			"Sin monto asignado"
		) : status === "pending" ? (
			"Pendiente"
		) : settledMinor ? (
			"Saldado"
		) : compact ? (
			"Al día"
		) : paidAt ? (
			<>
				<span>Reembolsado</span> · anotado el{" "}
				<time dateTime={paidAt} title={formatDateTime(paidAt)}>
					{shortDate(santiagoDate(paidAt))}
				</time>
			</>
		) : (
			"Reembolsado"
		);
	return (
		<div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 [overflow-wrap:anywhere] [contain:inline-size]">
			<Avatar participantId={participant.id} name={participant.name} size={compact ? 38 : 40} />
			<div className="max-w-full flex-[1_1_6rem]">
				<strong className="block leading-[1.35] [overflow-wrap:break-word]">
					{participant.name}
					{viewer === participant.id ? " (tú)" : ""}
				</strong>
				<p
					className={`text-sm leading-[1.45] font-semibold [overflow-wrap:break-word] ${compact ? "mt-0.5" : ""} ${statusColor}`}
				>
					{state}
				</p>
				{children}
			</div>
			<strong className="ml-auto max-w-full text-right text-[1.0625rem] tabular-nums">
				{formatMoney(shareAmountMinor, currency)}
				{status === "pending" && !!share.reimbursedMinor && (
					<span className="text-pending block text-sm">
						Pendiente {formatMoney(remainingMinor(share), currency)}
					</span>
				)}
			</strong>
		</div>
	);
}
