"use client";

import Image from "next/image";
import boleta from "@cuentala/brand/assets/boleta.webp";
import { ArrowRight } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { HeroAmount, Panel } from "@/components/ui/panel";
import { RowList, ListRow } from "@/components/ui/list-row";
import { SectionHeading } from "@/components/layout/page";
import { Notice } from "@/components/ui/notice";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BulkPaymentDialog } from "@/components/dashboard/bulk-payment-dialog";
import { Button, ButtonLink } from "@/components/ui/button";
import { ReviewTaps, useConfirmationGesture } from "@/components/ui/use-confirmation-gesture";
import { useHydrated } from "@/components/ui/use-hydrated";
import type { BulkPaymentResponse } from "@/lib/types/bulk-payment";
import type { PersonalDebtByParticipant } from "@/lib/types/dashboard";
import type { BankTransferDetails } from "@/lib/types/bank-account";
import type { UnappliedMoney } from "@/lib/types/transfer";
import { expenseCountLabel, formatMoney } from "@/lib/util/format";

interface DebtLabels {
	owed?: string;
	due?: string;
}

export type Simplification =
	| { agreementId: string }
	| {
			from: string;
			remainingMinor: number;
	  };

interface PersonalDebtOverviewProps {
	debts: PersonalDebtByParticipant[];
	labels?: Record<string, DebtLabels>;
	hint?: Simplification;
	viewerId: string;
}

function Creditor({
	debt,
	description,
	compact,
	hint,
}: {
	debt: PersonalDebtByParticipant;
	description?: string;
	compact: boolean;
	hint?: Simplification;
}) {
	const { participant, amountOwedMinor, unsupportedCurrency, amountOwedExpenseCount } = debt;
	const amount = formatMoney(amountOwedMinor);
	const person = (
		<div className="flex min-w-0 items-center gap-3.5">
			<Avatar participantId={participant.id} name={participant.name} size={compact ? 44 : 48} />
			<div className="min-w-0 leading-[1.3]">
				<h2
					className={
						compact ? "text-surface font-bold" : "text-surface text-lg leading-[1.3] font-bold"
					}
				>
					Le debes a {participant.name}
				</h2>
				<p className={compact ? "text-sm" : "text-[.9375rem]"}>
					{description ?? expenseCountLabel(amountOwedExpenseCount)}
				</p>
			</div>
		</div>
	);
	const action = !unsupportedCurrency && (
		<ButtonLink
			variant="secondary"
			size={compact ? "sm" : "md"}
			arrow={!compact}
			className={compact ? "" : "max-md:w-full"}
			href={`/transfers/new?to=${encodeURIComponent(participant.id)}`}
			aria-label={`Registrar pago a ${participant.name}`}
		>
			Registrar pago
		</ButtonLink>
	);
	return (
		<Panel
			tone="plum"
			className={
				compact
					? "flex flex-wrap items-center justify-between gap-3 px-6 py-5 md:px-6 md:py-5"
					: "md:px-8 md:py-[30px]"
			}
		>
			{person}
			{compact ? (
				<div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-3">
					<p className="text-surface text-2xl font-bold">{amount}</p>
					{action}
				</div>
			) : (
				<>
					<HeroAmount
						size="home"
						className="text-surface my-4 leading-none max-[340px]:text-[2.625rem] md:my-5"
					>
						{amount}
					</HeroAmount>
					{action}
				</>
			)}
			{hint && !unsupportedCurrency && (
				<Link
					href={
						"agreementId" in hint
							? `/settlements/${encodeURIComponent(hint.agreementId)}`
							: "/settlements"
					}
					className="border-blush/25 mt-5 flex min-h-11 items-center justify-between gap-3 border-t pt-4 text-[.9375rem] leading-[1.4] hover:underline"
				>
					{"agreementId" in hint ? (
						<span>
							<strong className="text-surface">Hay un acuerdo en curso.</strong> Espera a que
							termine antes de pagar.
						</span>
					) : (
						<span>
							{hint.remainingMinor ? (
								<>
									Podrías pagar{" "}
									<strong className="text-surface">{formatMoney(hint.remainingMinor)}</strong> en
									vez de {amount}
								</>
							) : (
								<strong className="text-surface">No tendrías que pagar nada</strong>
							)}{" "}
							si {hint.from} le transfiere directo a {participant.name}.
						</span>
					)}
					<ArrowRight aria-hidden size={18} />
				</Link>
			)}
		</Panel>
	);
}

export function PersonalDebtOverview({ debts, labels, hint, viewerId }: PersonalDebtOverviewProps) {
	const owed = debts.filter((d) => d.amountOwedMinor);
	const due = debts.filter((d) => d.amountDueToMeMinor);
	const mixed = debts.filter((d) => d.unsupportedCurrency);
	return (
		<>
			{mixed.map(({ participant }) => (
				<Notice tone="pending" key={participant.id}>
					Hay deudas en otra moneda con {participant.name}. No se incluyen en los montos en pesos.
				</Notice>
			))}
			{owed.length ? (
				<section aria-label="Lo que debes" className="grid min-w-0 gap-4">
					{owed.map((debt, i) => (
						<Creditor
							key={debt.participant.id}
							debt={debt}
							description={labels?.[debt.participant.id]?.owed}
							compact={i > 0}
							hint={i === 0 ? hint : undefined}
						/>
					))}
				</section>
			) : (
				!mixed.length && (
					<Panel
						tone="plum"
						className="flex items-center gap-[18px] max-[340px]:flex-wrap md:px-8 md:py-[30px]"
					>
						<Image
							src={boleta}
							alt=""
							width={104}
							height={104}
							className="size-[84px] shrink-0 rounded-full md:size-[104px]"
						/>
						<div>
							<h2 className="font-display text-surface text-[1.75rem] leading-[1.08] md:text-[2.125rem]">
								Estás al día.
							</h2>
							<p className="mt-1.5 leading-[1.4]">No le debes plata a nadie de la casa.</p>
						</div>
					</Panel>
				)
			)}
			{due.length > 0 && (
				<section>
					<SectionHeading action={{ href: "/transfers", label: "Ver pagos" }}>
						Te deben
					</SectionHeading>
					<RowList aria-label="Resumen de deudas por persona" className="mt-1">
						{due.map(({ participant, amountDueToMeMinor, amountDueToMeExpenseCount }) => (
							<ListRow
								key={participant.id}
								href={`/expenses?payer=${encodeURIComponent(viewerId)}&pending=true`}
								leading={
									<Avatar participantId={participant.id} name={participant.name} size={46} />
								}
								title={participant.name}
								description={
									labels?.[participant.id]?.due ?? expenseCountLabel(amountDueToMeExpenseCount)
								}
								amount={
									<span className="text-positive text-[1.375rem]">
										<span className="sr-only">Te debe </span>
										{formatMoney(amountDueToMeMinor)}
									</span>
								}
							/>
						))}
					</RowList>
				</section>
			)}
		</>
	);
}

interface UndatedPaymentProps {
	bankTransferDetailsByParticipantId?: Record<string, BankTransferDetails>;
	debts: PersonalDebtByParticipant[];
	unappliedByParticipantId?: Record<string, UnappliedMoney>;
}

/** Legacy payments have no bank date and their proofs are shared with the whole household. */
export function UndatedPayments({
	bankTransferDetailsByParticipantId = {},
	debts,
	unappliedByParticipantId = {},
}: UndatedPaymentProps) {
	const router = useRouter();
	const [selectedDebt, setSelectedDebt] = useState<PersonalDebtByParticipant | null>(null);
	const hydrated = useHydrated();
	const trigger = useConfirmationGesture();
	const [success, setSuccess] = useState("");
	const payable = debts.filter((debt) => !debt.unsupportedCurrency && debt.amountOwedMinor > 0);

	function showPaid(payment: BulkPaymentResponse) {
		// An older confirmation could add up two currencies, even if only pesos remain.
		const { unsupportedCurrency } = payment;
		const paidExpenses = expenseCountLabel(payment.paidExpenseCount);
		const { name } = payment.paidToParticipant;
		const summary = unsupportedCurrency
			? `${paidExpenses} a ${name}. Puede incluir gastos en otra moneda. No podemos confirmar el total en pesos.`
			: `${paidExpenses} por ${formatMoney(payment.amountPaidMinor)} a ${name}.`;
		const unknown =
			payment.evidence !== "reconstructed_unverified"
				? ""
				: unsupportedCurrency
					? " Solo conservamos el registro de una parte. No sabemos qué pasó con el resto."
					: ` Solo conservamos el registro de ${formatMoney(payment.recordedMinor)}. No sabemos qué pasó con el resto.`;
		const since = payment.voidedAt ? " Después se anuló." : "";
		setSuccess(
			payment.replayed
				? `Este pago ya estaba registrado ${payment.proofAttached ? "con" : "sin"} comprobante: ${summary}${unknown}${since} El reintento no modificó los comprobantes. Revisa el pago en Pagos.`
				: `Pago registrado: ${summary}`,
		);
		setSelectedDebt(null);
		router.refresh();
	}

	return (
		<>
			{success && (
				<Notice tone="success" role="status">
					{success}
				</Notice>
			)}
			{payable.length > 0 && (
				<RowList aria-label="Pagos sin fecha">
					{payable.map((debt) => (
						<li
							className="flex flex-wrap items-center justify-between gap-x-3 px-1 py-3"
							key={debt.participant.id}
						>
							<div className="flex min-w-0 items-center gap-3">
								<Avatar
									participantId={debt.participant.id}
									name={debt.participant.name}
									size={40}
								/>
								<div className="min-w-0">
									<strong>{debt.participant.name}</strong>
									<p className="text-ink-muted text-sm">
										Le debes {formatMoney(debt.amountOwedMinor)}
									</p>
								</div>
							</div>
							<Button
								aria-label={`Pago total sin fecha a ${debt.participant.name}: ${formatMoney(debt.amountOwedMinor)}`}
								disabled={!hydrated}
								onClick={(event) => {
									trigger.remember(event);
									setSelectedDebt(debt);
								}}
								variant="text"
								arrow
							>
								Pago total sin fecha
							</Button>
						</li>
					))}
				</RowList>
			)}

			{selectedDebt ? (
				<ReviewTaps value={trigger.lastTap}>
					<BulkPaymentDialog
						bankTransferDetails={
							bankTransferDetailsByParticipantId[selectedDebt.participant.id] ?? null
						}
						debt={selectedDebt}
						onClose={() => setSelectedDebt(null)}
						onPaid={showPaid}
						expectedUnapplied={unappliedByParticipantId[selectedDebt.participant.id]}
					/>
				</ReviewTaps>
			) : null}
		</>
	);
}
