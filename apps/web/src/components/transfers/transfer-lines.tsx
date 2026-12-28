import { paymentIcon } from "@/components/transfers/payment-icon";
import { IconDisc, ListRow } from "@/components/ui/list-row";
import { ChevronDown } from "lucide-react";
import { joinLabels, type LabelPurchase } from "@/components/transfers/purchase-labels";
import type { TransferLine } from "@/lib/types/transfer";
import { formatMoney } from "@/lib/util/format";

const VISIBLE_LINES = 8;

function changeLabel(line: TransferLine, before: TransferLine | undefined): string | null {
	if (!before) return "Nuevo";
	if (before.amountMinor !== line.amountMinor) return `Antes ${formatMoney(before.amountMinor)}`;
	return before.expenseVersion === line.expenseVersion && before.owedMinor === line.owedMinor
		? null
		: "Actualizado";
}

function Line({
	change,
	detail,
	later,
	line,
}: {
	change: string | null;
	/** The date, and which purchase of that day it is when there are several. */
	detail?: string;
	/** The purchase is dated after the transfer. */
	later: boolean;
	line: TransferLine;
}) {
	return (
		<ListRow
			leading={<IconDisc icon={paymentIcon(line.iconKey)} />}
			title={line.name}
			description={
				<>
					{detail && (
						<span className="block">
							{detail} · debes {formatMoney(line.owedMinor)}
						</span>
					)}
					<span className="block">
						{line.remainingMinor ? `Quedan ${formatMoney(line.remainingMinor)}` : "Queda al día"}
					</span>
					{later && <span className="text-pending-strong block">Compra posterior</span>}
					{change && <span className="text-pending-strong block font-bold">{change}</span>}
				</>
			}
			amount={formatMoney(line.amountMinor)}
		/>
	);
}

/** What a transfer pays, expense by expense, in order. */
export function TransferLines({
	labelOf,
	lines,
	paidOn,
	previous = null,
}: {
	labelOf: LabelPurchase;
	lines: TransferLine[];
	/** The day of the transfer, to point out purchases made after it. */
	paidOn?: string;
	/** The review that was rejected, to point out what is different now. */
	previous?: TransferLine[] | null;
}) {
	const before = new Map(previous?.map((line) => [line.expenseId, line]));
	const rows = lines.map((line) => {
		const { label, detail } = labelOf(line);
		return (
			<Line
				change={previous && changeLabel(line, before.get(line.expenseId))}
				detail={label === line.name ? undefined : detail}
				key={line.expenseId}
				later={paidOn !== undefined && line.expenseDate > paidOn}
				line={line}
			/>
		);
	});
	const current = new Set(lines.map(({ expenseId }) => expenseId));
	const removed = previous?.filter(({ expenseId }) => !current.has(expenseId)) ?? [];
	const hidden = rows.slice(VISIBLE_LINES);
	return (
		<div className="min-w-0">
			<ol className="divide-line border-line divide-y border-y">{rows.slice(0, VISIBLE_LINES)}</ol>
			{hidden.length ? (
				// A changed review opens by itself, so nothing that changed stays out of sight.
				<details className="group border-line border-b" open={Boolean(previous)}>
					<summary className="text-ink-muted hover:text-ink flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
						<ChevronDown
							aria-hidden
							className="transition-transform group-open:rotate-180 motion-reduce:transition-none"
							size={16}
						/>
						{hidden.length === 1 ? "1 gasto más" : `${hidden.length} gastos más`}
					</summary>
					<ol className="divide-line border-line divide-y border-t" start={VISIBLE_LINES + 1}>
						{hidden}
					</ol>
				</details>
			) : null}
			{removed.length ? (
				<p className="text-ink-muted mt-2 text-sm leading-5 [overflow-wrap:anywhere]">
					Ya no paga: {joinLabels(removed, labelOf)}.
				</p>
			) : null}
		</div>
	);
}
