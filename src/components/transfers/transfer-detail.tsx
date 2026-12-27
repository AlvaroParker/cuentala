"use client";

import { Ban } from "lucide-react";
import { paymentIcon } from "@/components/transfers/payment-icon";
import { Avatar } from "@/components/ui/avatar";
import { SectionHeading } from "@/components/layout/page";
import { Panel } from "@/components/ui/panel";
import { Notice as Status } from "@/components/ui/notice";
import { Disclosure } from "@/components/ui/disclosure";
import { ListRow, RowList, IconDisc } from "@/components/ui/list-row";
import { shortDate } from "@/components/payments/short-date";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Notice, UnsupportedCurrencyNotice } from "@/components/transfers/notice";
import { VoidDialog } from "@/components/transfers/transfer-corrections";
import { TransferProofs } from "@/components/transfers/transfer-proofs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ReviewTaps, useConfirmationGesture } from "@/components/ui/use-confirmation-gesture";
import type { TransferAllocation, TransferDetail } from "@/lib/types/transfer";
import { cn } from "@/lib/util/cn";
import { formatDateTime, formatExpenseDate, formatMoney } from "@/lib/util/format";
import { withoutDepartureNote } from "@/lib/util/participant-names";

const ORIGINS: Record<TransferDetail["source"], string> = {
	bulk: "Pago total de lo que se debía",
	exact: "Transferencia por un monto exacto",
	initial: "Pago anotado al crear el gasto",
	mark: "Pago marcado en un gasto",
};

const RELEASES: Record<NonNullable<TransferAllocation["releaseReason"]>, string> = {
	expense_edited: "Se editó el gasto",
	released: "Se corrigió el pago",
	reopened: "Se marcó como pendiente",
	voided: "Se anuló la transferencia",
};

interface TransferDetailViewProps {
	initialStatus: { message: string; informational?: boolean } | null;
	/** Whether the person looking made the transfer. The recipient can only read it. */
	sent: boolean;
	transfer: TransferDetail;
}

/** Where the money of one transfer is now, where it was before, and how to correct it. */
export function TransferDetailView({ initialStatus, sent, transfer }: TransferDetailViewProps) {
	const router = useRouter();
	// An object, so that doing the same thing twice is announced twice.
	const [status, setStatus] = useState(initialStatus);
	const statusRef = useRef<HTMLDivElement>(null);
	const gesture = useConfirmationGesture();
	const [correction, setCorrection] = useState<string | null>(null);
	const [refreshing, startRefresh] = useTransition();
	const { allocations, creditor, debtor, heldMinor, shares, unappliedMinor, userNames } = transfer;
	const counterparty = sent ? creditor : debtor;
	const name = counterparty.member ? counterparty.name : withoutDepartureNote(counterparty.name);
	const voided = transfer.voidedAt !== null;
	const byAgreement = !!transfer.redirectedMinor;
	const retired =
		allocations.some((a) => a.decision === "archive" || a.decision === "cancel") &&
		!transfer.appliedMinor &&
		!unappliedMinor &&
		!heldMinor;
	const active = allocations.filter(({ releasedAt }) => !releasedAt);
	const missingBalance = active.some(({ shareId }) => !shares[shareId]);
	const released = allocations.filter(({ releasedAt }) => releasedAt);
	const { unsupportedCurrency } = transfer;
	// Older payments may have lost part of their record. Without pesos there is no total to compare.
	const originalMinor = unsupportedCurrency ? undefined : transfer.originalAmountMinor;
	const recorded = formatMoney(transfer.amountMinor);
	const total = unsupportedCurrency
		? "Otra moneda"
		: formatMoney(originalMinor ?? transfer.amountMinor);
	// A refresh can change the expenses an open confirmation would make pending.
	// A new proof or a changed description leaves the reviewed debts alone.
	const review = JSON.stringify([
		transfer.id,
		voided,
		byAgreement,
		unsupportedCurrency,
		unappliedMinor,
		active.map(({ id, shareId, held }) => [
			id,
			held,
			shares[shareId]?.remainingMinor,
			shares[shareId]?.reimbursedMinor,
		]),
	]);
	if (correction && correction !== review) {
		setCorrection(null);
		setStatus({
			message: "La transferencia cambió. Revisa los saldos antes de confirmar.",
			informational: true,
		});
	}

	// The message is about what just happened, so opening this address again must not repeat it.
	useEffect(() => {
		if (initialStatus) window.history.replaceState(null, "", window.location.pathname);
	}, [initialStatus]);

	// A correction removes the button that started it, so the focus moves to its result.
	useEffect(() => {
		if (!status) return;
		statusRef.current?.focus({ preventScroll: true });
		statusRef.current?.scrollIntoView({ block: "center" });
	}, [status]);

	const refresh = () => startRefresh(() => router.refresh());

	function finish(message: string) {
		setCorrection(null);
		setStatus({ message });
		refresh();
	}

	const unused = unappliedMinor - (transfer.creditMinor ?? 0);
	return (
		<div
			aria-busy={refreshing}
			className="grid grid-cols-1 items-start gap-8 [overflow-wrap:anywhere] md:grid-cols-[minmax(0,1fr)_320px] md:gap-9 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14"
		>
			<div className="min-w-0">
				<p className="font-display mb-7 text-[2.0625rem] leading-[1.08] md:hidden" aria-hidden>
					Pago
				</p>
				{status && (
					<div ref={statusRef} tabIndex={-1} role="status" className="mb-7 outline-none">
						<Status tone={status.informational ? "info" : "success"}>
							<strong>{status.message}</strong>
						</Status>
					</div>
				)}
				<Panel tone={sent ? "plum" : "blush"}>
					<h1 className={cn("font-bold", sent && "text-surface")}>
						<span className="flex items-center gap-3.5">
							<Avatar participantId={counterparty.id} name={name} size={48} />
							<span className="min-w-0 text-lg leading-[1.3]">
								{sent ? `Le transferiste a ${name}` : `${name} te transfirió`}
								<span
									className={cn(
										"block text-[.9375rem] font-normal",
										sent ? "text-blush" : "text-ink-muted",
									)}
								>
									{transfer.paidOn
										? `Hecha el ${formatExpenseDate(transfer.paidOn)}`
										: "Sin fecha de pago"}
								</span>
							</span>
						</span>
						<span
							className={cn(
								"font-display mt-3 block text-[3.125rem] leading-none md:text-[4rem]",
								voided && "line-through",
							)}
						>
							{originalMinor === null && <span className="text-2xl">Al menos </span>}
							{total}
						</span>
					</h1>
					{originalMinor === undefined || originalMinor === transfer.amountMinor ? null : (
						<p className="mt-2 text-sm leading-6">
							{originalMinor === null
								? `No conservamos el monto original de este pago. Solo tenemos registro de ${recorded}, pero pudo ser mayor.`
								: `Este pago se confirmó por ${total}, pero solo conservamos el registro de ${recorded}. No sabemos qué pasó con el resto, así que no se puede aplicar a ningún gasto.`}
						</p>
					)}
					{counterparty.member ? null : (
						<Badge className="mt-3">{name} ya no está en el hogar</Badge>
					)}
				</Panel>
				<div className="mt-7 grid gap-3 empty:hidden">
					{!voided && !unsupportedCurrency && unused > 0 && (
						<Notice>
							<strong>{formatMoney(unused)} no están pagando nada.</strong>
							<p>El dinero ya se registró. Revisa el historial antes de anotar otro pago.</p>
						</Notice>
					)}
					{unsupportedCurrency ? <UnsupportedCurrencyNotice /> : null}
					{voided ? (
						<Notice>
							<p>
								<strong>Anulada.</strong>{" "}
								{userNames[transfer.voidedByUserId ?? ""] ?? "Alguien que ya no está"} indicó el{" "}
								{formatDateTime(transfer.voidedAt!)} que esta transferencia no se hizo. No paga
								ningún gasto. El registro y sus comprobantes se conservan como antecedente.
							</p>
						</Notice>
					) : null}
					{!unsupportedCurrency && !voided && transfer.creditMinor ? (
						<p className="text-positive-strong">
							<strong>
								{formatMoney(transfer.creditMinor)}{" "}
								{sent ? "a tu favor" : `a favor de ${debtor.name}`}.
							</strong>{" "}
							Se descontarán automáticamente de próximos gastos entre ustedes.
						</p>
					) : null}
					{!voided && retired ? (
						<p className="text-ink-muted">
							Pago archivado. Se conservan el historial y los comprobantes.
						</p>
					) : null}
				</div>

				<section aria-labelledby="transfer-pays" className="mt-8">
					<SectionHeading id="transfer-pays">Qué paga</SectionHeading>
					{transfer.redirectId && (
						<p className="mt-2 text-sm leading-6">
							{byAgreement
								? "Este pago redujo varias deudas. Para anularlo, el grupo debe deshacer el acuerdo primero."
								: "El pago se registró para un acuerdo y no está aplicado a ese grupo de deudas."}{" "}
							<Link
								href={`/settlements/${encodeURIComponent(transfer.redirectId)}`}
								className="text-accent-strong font-semibold underline underline-offset-4"
							>
								Ver acuerdo
							</Link>
						</p>
					)}
					{missingBalance && !unsupportedCurrency ? (
						<div className="mt-2 text-sm leading-6" role="alert">
							No pudimos comprobar todos los saldos. Actualiza antes de corregir la transferencia.
							<Button disabled={refreshing} onClick={refresh} variant="ghost">
								Actualizar saldos
							</Button>
						</div>
					) : null}

					{active.length ? (
						<RowList className="mt-3">
							{active.map((a) => {
								const share = shares[a.shareId];
								const later =
									share &&
									!a.held &&
									!a.appliedAt &&
									transfer.paidOn &&
									share.expenseDate > transfer.paidOn;
								return (
									<ListRow
										key={a.id}
										leading={<IconDisc icon={paymentIcon(share?.iconKey)} />}
										title={a.expenseName}
										href={a.held ? undefined : `/expenses/${encodeURIComponent(a.expenseId)}`}
										amount={unsupportedCurrency ? undefined : formatMoney(a.amountMinor)}
										description={
											<>
												{share && shortDate(share.expenseDate)}
												{a.held
													? " · Gasto eliminado"
													: unsupportedCurrency || !share
														? null
														: share.remainingMinor
															? ` · Quedan ${formatMoney(share.remainingMinor)} por pagar`
															: " · Pagado por completo"}
												{later && (
													<span className="block">
														Compra posterior a la transferencia. La deuda baja desde el día de la
														compra.
													</span>
												)}
											</>
										}
									/>
								);
							})}
						</RowList>
					) : byAgreement ? null : (
						<p className="text-ink-muted mt-2">Ahora no paga ningún gasto.</p>
					)}
					{released.length ? (
						<Disclosure className="mt-7" summary={`Lo que pagó antes (${released.length})`}>
							<ul className="divide-line divide-y">
								{released.map((allocation) => (
									<li
										className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 py-3"
										key={allocation.id}
									>
										<div className="min-w-0">
											<p className="font-bold [overflow-wrap:anywhere]">{allocation.expenseName}</p>
											<p className="text-ink-muted text-sm leading-5 [overflow-wrap:anywhere]">
												{allocation.decision === "archive"
													? "Pago archivado"
													: allocation.decision === "cancel"
														? "Monto anulado"
														: allocation.decision === "credit"
															? "Saldo a favor al eliminar el gasto"
															: allocation.releaseReason
																? RELEASES[allocation.releaseReason]
																: "No quedó registrado el motivo"}
												{" · "}
												{formatDateTime(allocation.releasedAt!)}
												{userNames[allocation.releasedByUserId ?? ""]
													? ` · ${userNames[allocation.releasedByUserId!]}`
													: ""}
											</p>
										</div>
										<p className="text-ink-muted text-right text-sm leading-5 tabular-nums">
											{unsupportedCurrency ? null : formatMoney(allocation.amountMinor)}
										</p>
									</li>
								))}
							</ul>
						</Disclosure>
					) : null}
				</section>
			</div>
			<div className="grid min-w-0 gap-7">
				<dl className="order-2 grid gap-2 text-[.9375rem]">
					<div className="flex flex-wrap justify-between gap-x-3">
						<dt className="text-ink-muted">Anotado</dt>
						<dd className="font-semibold">{formatDateTime(transfer.recordedAt)}</dd>
					</div>
					{userNames[transfer.recordedByUserId] && (
						<div className="flex flex-wrap justify-between gap-x-3">
							<dt className="text-ink-muted">Por</dt>
							<dd className="font-semibold">{userNames[transfer.recordedByUserId]}</dd>
						</div>
					)}
					<div className="text-ink-muted text-sm">
						<dt className="sr-only">Origen</dt>
						<dd>
							{ORIGINS[transfer.source]}.
							{transfer.evidence === "recorded"
								? null
								: " Es anterior al historial de transferencias, así que la reconstruimos a partir de los pagos que ya estaban registrados."}
							{transfer.evidence === "reconstructed_unverified" && unsupportedCurrency
								? " El pago original pudo cubrir más de lo que se ve aquí."
								: null}
						</dd>
					</div>
				</dl>
				<TransferProofs
					canAdd={sent && !voided && !retired && !unsupportedCurrency}
					onAdded={() => finish("Comprobante guardado.")}
					transfer={transfer}
				/>
				{sent &&
				!byAgreement &&
				!voided &&
				!retired &&
				!heldMinor &&
				!unsupportedCurrency &&
				!missingBalance ? (
					<section aria-labelledby="transfer-void" className="border-line order-3 border-t pt-3">
						<h2 className="text-ink-muted text-[.9375rem]" id="transfer-void">
							¿Lo anotaste por error? Anúlalo solo si la plata nunca se movió.
						</h2>
						<Button
							className="text-danger"
							disabled={refreshing}
							onClick={(event) => {
								gesture.remember(event);
								setCorrection(review);
							}}
							variant="text"
						>
							<Ban aria-hidden size={17} /> Anular pago
						</Button>
					</section>
				) : null}
			</div>

			<ReviewTaps.Provider value={gesture.lastTap}>
				<VoidDialog
					key={correction ? "voiding" : "idle"}
					onChanged={refresh}
					onClose={() => setCorrection(null)}
					onDone={finish}
					open={
						correction !== null &&
						!byAgreement &&
						!voided &&
						!heldMinor &&
						!unsupportedCurrency &&
						!missingBalance
					}
					transfer={transfer}
				/>
			</ReviewTaps.Provider>
		</div>
	);
}
