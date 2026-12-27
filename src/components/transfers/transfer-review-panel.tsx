import { Check } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { ChoiceField } from "@/components/ui/choice-field";
import { Dialog } from "@/components/ui/dialog";
import { BRAND } from "@/lib/const/brand";
import { shortDate } from "@/components/payments/short-date";
import Link from "next/link";
import { type MouseEventHandler, useEffect, useRef, useState } from "react";
import { Notice, UnappliedMoneyNotice } from "@/components/transfers/notice";
import {
	joinLabels,
	type LabelPurchase,
	type Purchase,
} from "@/components/transfers/purchase-labels";
import { TransferLines } from "@/components/transfers/transfer-lines";
import { Button } from "@/components/ui/button";
import type { TransferLine, TransferReview } from "@/lib/types/transfer";
import { formatDateTime, formatExpenseDate, formatMoney } from "@/lib/util/format";

interface TransferReviewPanelProps {
	error: string;
	file: File | null;
	labelOf: LabelPurchase;
	onBack: () => void;
	onConfirm: MouseEventHandler<HTMLButtonElement>;
	paidOn: string;
	pending: boolean;
	progress: number | null;
	/** Set when the debt changed after a first confirmation. */
	rejected: { lines: TransferLine[]; message: string } | null;
	review: TransferReview;
	/** Chosen expenses that the amount does not reach. */
	unreached: Purchase[];
}

function Balance({ amountMinor, label }: { amountMinor: number; label: string }) {
	return (
		<div className="flex flex-wrap items-baseline justify-between gap-x-4 py-3">
			<dt className="min-w-0">{label}</dt>
			<dd className="shrink-0 font-semibold tabular-nums">{formatMoney(amountMinor)}</dd>
		</div>
	);
}

/** Everything the person should know before the transfer is recorded. */
export function TransferReviewPanel({
	error,
	file,
	labelOf,
	onBack,
	onConfirm,
	paidOn,
	pending,
	progress,
	rejected,
	review,
	unreached,
}: TransferReviewPanelProps) {
	// Acknowledgement belongs only to the review the person actually saw.
	const [acknowledged, setAcknowledged] = useState<TransferReview | null>(null);
	const [rechecked, setRechecked] = useState<TransferReview | null>(null);
	const confirmed = acknowledged === review;
	const notice = useRef<HTMLDivElement>(null);
	const { amountMinor, lines, paidToParticipant, similar, unapplied } = review;
	const { name } = paidToParticipant;
	const total = formatMoney(amountMinor);
	const possibleDuplicate = similar.length > 0 || unapplied !== null;
	const needsConfirmation =
		(possibleDuplicate && !confirmed) || (rejected !== null && rechecked !== review);
	// A debt cannot go down before its purchase exists, whatever the day of the transfer.
	const later = lines.filter(({ expenseDate }) => expenseDate > paidOn);
	const laterMinor = later.reduce((sum, line) => sum + line.amountMinor, 0);

	useEffect(() => {
		if (rejected) notice.current?.focus();
	}, [rejected]);

	return (
		<Dialog
			open
			focusTitle
			size="wide"
			scrollableReview
			title="Revisa antes de registrar"
			onClose={() => {
				if (!pending) onBack();
			}}
			actions={
				<>
					<Button
						loading={pending}
						loadingLabel="Registrando…"
						disabled={needsConfirmation}
						onClick={onConfirm}
					>
						<Check aria-hidden size={18} />
						Registrar {total}
					</Button>
					<Button disabled={pending} onClick={onBack} variant="secondary">
						Volver a editar
					</Button>
				</>
			}
		>
			<div className="grid min-w-0 gap-3.5 [overflow-wrap:anywhere]">
				{rejected ? (
					<Notice noticeRef={notice} role="alert">
						<p>{rejected.message}</p>
					</Notice>
				) : null}
				<div className="flex items-center gap-3">
					<Avatar participantId={paidToParticipant.id} name={name} size={48} />
					<div className="min-w-0">
						<p className="text-ink-muted text-[.9375rem]">
							Le transferiste a {name} el {shortDate(paidOn)}
						</p>
						<p className="font-display text-[2.375rem] leading-[1.1]">{total}</p>
						<p className="text-ink-muted text-sm">
							{file ? `Con el comprobante «${file.name}»` : "Sin comprobante"}
						</p>
					</div>
				</div>
				{similar.length ? (
					<Notice>
						<p>
							{similar.length === 1
								? `Ya hay un pago a ${name} de ${total} que podría ser el mismo.`
								: `Hay ${similar.length} transferencias a esta persona que podrían coincidir con este pago de ${total}. Revisa que no sea una de ellas.`}
						</p>
						<ul>
							{similar.map((transfer) => (
								<li key={transfer.id}>
									<Link
										className="text-warning-strong inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
										href={`/transfers/${encodeURIComponent(transfer.id)}`}
									>
										{transfer.paidOn
											? `Ver la del ${formatExpenseDate(transfer.paidOn)}`
											: `Ver la que no tiene fecha de pago, registrada el ${formatDateTime(transfer.recordedAt)}`}
									</Link>
								</li>
							))}
						</ul>
					</Notice>
				) : null}
				{unapplied ? <UnappliedMoneyNotice money={unapplied} /> : null}
				<section aria-labelledby="transfer-lines-heading" className="min-w-0">
					<h3 className="sr-only" id="transfer-lines-heading">
						{lines.length === 1 ? "Paga este gasto" : "Paga estos gastos, en este orden"}
					</h3>
					<TransferLines
						labelOf={labelOf}
						lines={lines}
						paidOn={paidOn}
						previous={rejected?.lines ?? null}
					/>
					{unreached.length ? (
						<p className="text-pending-strong mt-2 text-sm leading-5 [overflow-wrap:anywhere]">
							El monto no alcanza para: {joinLabels(unreached, labelOf)}.
						</p>
					) : null}
					{later.length ? (
						<p className="text-pending-strong mt-2 text-sm leading-5">
							{formatMoney(laterMinor)}{" "}
							{later.length === 1
								? "son para una compra posterior a esta transferencia. Esa deuda baja desde el día de la compra"
								: "son para compras posteriores a esta transferencia. Cada deuda baja desde el día de su compra"}
							, aunque el pago quede con fecha {formatExpenseDate(paidOn)}. Revisa que la fecha esté
							bien.
						</p>
					) : null}
					<dl className="divide-line mt-1.5 divide-y">
						<Balance amountMinor={review.remainingDebtMinor + amountMinor} label="Le debes hoy" />
						<Balance amountMinor={review.remainingDebtMinor} label="Le deberás después" />
						{review.amountDueToMeMinor ? (
							<Balance
								amountMinor={review.amountDueToMeMinor}
								label="Te debe por separado, no cambia"
							/>
						) : null}
					</dl>
				</section>
				<div className="grid min-w-0 gap-2">
					{possibleDuplicate && (
						<ChoiceField
							id="confirm-distinct"
							checked={confirmed}
							disabled={pending}
							onChange={(event) => setAcknowledged(event.target.checked ? review : null)}
							label="Es otra transferencia"
							hint={`Hice una de ${total} que todavía no está anotada.`}
						/>
					)}
					{rejected && (
						<ChoiceField
							id="confirm-changes"
							checked={rechecked === review}
							disabled={pending}
							onChange={(event) => setRechecked(event.target.checked ? review : null)}
							label="Revisé los cambios"
							hint={`Transferí ${total}${file ? " y el comprobante corresponde a ese monto" : ""}. Quiero registrarlo así.`}
						/>
					)}
					<p className="text-ink-muted text-sm leading-5">
						{BRAND.name} no mueve plata. Regístralo solo si ya transferiste en tu banco.
					</p>
					{progress !== null ? (
						<p className="text-ink-muted text-sm tabular-nums" role="status">
							{progress < 100 ? `Subiendo comprobante ${progress}%` : "Guardando el registro…"}
						</p>
					) : null}
					{error ? (
						<p className="text-danger text-sm" role="alert">
							{error}
						</p>
					) : null}
				</div>
			</div>
		</Dialog>
	);
}
