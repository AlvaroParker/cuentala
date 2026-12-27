import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { shortDate } from "@/components/household/bill-display";
import { Page, SectionHeading } from "@/components/layout/page";
import { Panel } from "@/components/ui/panel";
import { RowList } from "@/components/ui/list-row";
import { AgreementStep, PeoplePair } from "@/components/settlements/agreement-flow";
import { findBankTransferDetails } from "@/lib/db/bank-accounts";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import {
	AgreementResponse,
	type Decision,
	ProposeAgreement,
} from "@/components/settlements/agreement-actions";
import {
	agreementStatus,
	isStale,
	RedirectSummary,
} from "@/components/settlements/agreement-history";
import { AgreementNotice } from "@/components/settlements/agreement-notice";
import { RedirectPayment, PaymentDestination } from "@/components/settlements/redirect-payment";
import { getRedirectReview } from "@/lib/db/redirect-payment";
import { santiagoDate } from "@/lib/util/calendar";
import {
	listNames,
	participantNames,
	relationText,
	type Term,
} from "@/components/settlements/agreement-terms";
import { requireHouseholdPage } from "@/lib/auth/page";
import { findAgreement } from "@/lib/db/settlements";
import { formatDateTime, formatExpenseDate, formatMoney } from "@/lib/util/format";

export const metadata: Metadata = { title: "Detalle del acuerdo" };

/** Why an open proposal can no longer be accepted. */
const STALE_REASONS: Record<string, string> = {
	expense_changed:
		"Una de las deudas cambió después de la propuesta, por un pago o una corrección del gasto.",
	uncovered_payment: "No podemos comprobar todos los pagos registrados en una de las deudas.",
	inconsistent_parties: "En una de las deudas, quien debe y quien cobra ya no coinciden.",
	member_inactive: "Una de las personas ya no tiene acceso activo a la casa.",
	incomplete_terms: "A la propuesta le faltan datos para aplicarla.",
};

const CLOSED = {
	withdrawn: ["retiró", "retiraste"],
	declined: ["rechazó", "rechazaste"],
	outdated: ["cerró", "cerraste"],
} as const;

export default async function AgreementPage({
	params,
	searchParams,
}: {
	params: Promise<{ id: string }>;
	searchParams: Promise<{ aviso?: string | string[] }>;
}) {
	const { actor } = await requireHouseholdPage();
	const [{ id }, { aviso }] = await Promise.all([params, searchParams]);
	const result = await findAgreement(actor, id);
	if (result.err) throw new Error("Could not read agreement");
	if (!result.val) notFound();
	const { agreement: a, names, participants, lines, reversalToken } = result.val;
	const me = actor.participantId;
	const who = (person: string) => names.get(person) ?? "Exintegrante";
	const reversal = a.kind === "reversal";
	const related = a.reversesId ?? a.reversalId;
	const open = !a.appliedAt && !a.closedAt;
	const needsPayment = open && !reversal && !!a.approvedAt;
	const review = needsPayment && a.payerId === me ? await getRedirectReview(actor, id) : null;
	const stale = isStale(a);
	const money = formatMoney(a.amountMinor);
	const applies = reversal ? "deshará" : "aplicará";
	const waiting = participants
		.filter((p) => !p.agreedAt && p.participantId !== me)
		.map((p) => who(p.participantId));
	const waitingText = waiting.length ? `Falta la respuesta de ${listNames(waiting)}.` : "";
	const staleReason = a.blocker
		? (STALE_REASONS[a.blocker] ?? "Las deudas cambiaron después de la propuesta.")
		: undefined;

	const decisions: Decision[] = [];
	if (open && !stale && !a.agreedAt) decisions.push("agree", "decline");
	if (open && !stale && a.proposedBy === me) decisions.push("withdraw");
	if (stale) decisions.push("close");

	const relation = (l: (typeof lines)[number]) => relationText(l.debtorId, l.creditorId, me, who);
	const terms: Term[] = lines.map((l) => ({
		shareId: l.shareId,
		relation: relation(l),
		expense: l.expenseName,
		date: formatExpenseDate(l.expenseDate),
		change: reversal
			? `Vuelve a sumar ${money}`
			: `De ${formatMoney(l.owedMinor)} a ${formatMoney(l.owedMinor - l.amountMinor)}`,
	}));
	// Anything that would change what an open confirmation says or does.
	const version = JSON.stringify([
		a.appliedAt,
		a.closedAt,
		a.blocker,
		a.reversalId,
		a.reversedAt,
		participants.map((p) => [p.participantId, p.agreedAt]),
		reversalToken ?? null,
	]);
	const undoable = a.kind === "offset" && !!a.appliedAt && !a.reversedAt && !a.reversalId;

	// A query string can request focus, but only the current membership's saved action
	// can produce a confirmation, including after someone else's later response.
	const recorded =
		a.payerId === me && !reversal && a.paymentDecision
			? a.paymentDecision === "applied"
				? "Pago registrado y aplicado."
				: a.paymentDecision === "unapplied"
					? "Transferencia registrada sin aplicar."
					: "Acuerdo cerrado sin registrar otra transferencia."
			: a.closedBy === me && a.closeReason
				? `Tú ${CLOSED[a.closeReason][1]} la propuesta. Ningún saldo cambió.`
				: a.agreedAt
					? a.proposedBy === me
						? "Propusiste y aceptaste este acuerdo."
						: "Tu aceptación quedó registrada."
					: null;
	const notice = aviso === "guardado" || aviso === "repetido" ? recorded : null;

	const signers = participants.toSorted(
		(x, y) =>
			Number(!x.agreedAt) - Number(!y.agreedAt) ||
			(x.agreedAt ?? "").localeCompare(y.agreedAt ?? ""),
	);
	const canTransfer =
		review &&
		a.recipientId &&
		!stale &&
		!review.blocker &&
		!review.matches.length &&
		!review.unappliedMinor;
	const details =
		canTransfer && a.recipientId
			? await findBankTransferDetails(actor.householdId, a.recipientId)
			: null;
	const title = reversal
		? "Deshacer el acuerdo"
		: a.payerId
			? "Acuerdo de pago"
			: "Compensación de deudas";
	const today = santiagoDate();
	const proposed =
		(a.proposedBy === me ? "Hiciste la propuesta" : "Lo propuso " + who(a.proposedBy)) +
		" el " +
		shortDate(santiagoDate(a.proposedAt), today) +
		".";
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page
				title={title}
				back={{ href: "/settlements#agreements", label: "Volver" }}
				description={
					canTransfer
						? "Todos aceptaron. Aún no se descuenta nada. Revisa si ya pagaste antes de transferir dinero."
						: proposed
				}
				className="[overflow-wrap:anywhere]"
			>
				{notice && (
					<AgreementNotice
						key={notice}
						informational={aviso === "repetido"}
						message={
							aviso === "repetido" ? `Esta respuesta ya estaba registrada. ${notice}` : notice
						}
					/>
				)}

				<div className="mt-5 grid items-start gap-8 md:grid-cols-2 md:gap-9 lg:gap-14">
					<div
						className={canTransfer ? "contents md:grid md:min-w-0 md:gap-7" : "grid min-w-0 gap-7"}
					>
						{canTransfer && a.recipientId ? (
							<PaymentDestination
								details={details?.ok ? details.val : null}
								recipientId={a.recipientId}
								recipient={who(a.recipientId)}
								amountMinor={a.amountMinor}
							/>
						) : (
							<Panel tone="blush">
								<h2 className="font-bold">{agreementStatus(a)}</h2>
								{a.payerId && a.recipientId && (
									<div className="border-line-strong mt-2 flex flex-wrap items-center gap-3 border-t py-3">
										<PeoplePair compact from={a.payerId} to={a.recipientId} names={names} />
										<strong className="min-w-0 flex-1 max-[360px]:basis-full">
											{who(a.payerId)} {open && !reversal && !stale ? "le pagaría a" : "a"}{" "}
											{who(a.recipientId)}
										</strong>
										<strong className="text-xl tabular-nums">{money}</strong>
									</div>
								)}
								{a.payerId ? (
									<RedirectSummary agreement={a} viewerId={me} who={who} />
								) : (
									<>
										<p className="mt-4 font-semibold tabular-nums">
											{money} por deuda · Sin transferencia de dinero
										</p>
										{a.appliedAt ? (
											<p>
												{reversal
													? "Las deudas volvieron a aumentar"
													: "Se descontó el monto de cada deuda"}{" "}
												el {formatDateTime(a.appliedAt)}
											</p>
										) : a.closedAt && a.closedBy && a.closeReason ? (
											<p>
												{a.closedBy === me
													? `Tú ${CLOSED[a.closeReason][1]}`
													: `${who(a.closedBy)} ${CLOSED[a.closeReason][0]}`}{" "}
												la propuesta el {formatDateTime(a.closedAt)}
												<span className="block">Esta propuesta no cambió ningún saldo.</span>
											</p>
										) : stale ? (
											<p className="text-pending-strong max-w-prose">
												{staleReason} Ya no se puede aceptar y ningún saldo cambió. Cualquier
												persona de la propuesta puede cerrarla.
											</p>
										) : (
											<p className="max-w-prose">
												Todavía no cambia ningún saldo. Se {applies} automáticamente cuando acepten
												todas las personas.
												{a.agreedAt && waiting.length ? ` Ya aceptaste. ${waitingText}` : ""}
											</p>
										)}
									</>
								)}
								{a.reversedAt && (
									<p>
										Los pagos reales se conservaron al revertir el acuerdo el{" "}
										{formatDateTime(a.reversedAt)}
									</p>
								)}
							</Panel>
						)}
						<section className={canTransfer ? "max-md:order-last" : undefined}>
							<SectionHeading>
								{open && !stale && !reversal
									? "Deudas que bajarían"
									: "Deudas de la propuesta original"}
							</SectionHeading>
							{(!open || stale || reversal) && (
								<p className="text-ink-muted mt-2 text-sm">
									Montos revisados en ese momento, antes y después del descuento.
								</p>
							)}
							<RowList className="mt-2">
								{lines.map((l) => (
									<li key={l.shareId} className="relative flex flex-wrap items-center gap-3 py-3.5">
										<PeoplePair compact from={l.debtorId} to={l.creditorId} names={names} />
										<div className="min-w-0 flex-1 max-[350px]:basis-full">
											<strong>
												{open && !stale && !reversal
													? relation(l)
													: who(l.debtorId) + " le debía a " + who(l.creditorId)}
											</strong>
											<p className="text-ink-muted text-sm">
												<Link
													className="hover:text-accent-strong underline underline-offset-4 before:absolute before:inset-0"
													prefetch={false}
													href={
														"/expenses/" +
														encodeURIComponent(l.expenseId) +
														(l.deletedAt ? "/history" : "")
													}
												>
													{l.expenseName}
												</Link>{" "}
												· {shortDate(l.expenseDate, today)} · De {formatMoney(l.owedMinor)} a{" "}
												{formatMoney(l.owedMinor - l.amountMinor)}
											</p>
										</div>
										<strong className="ml-auto tabular-nums">−{formatMoney(l.amountMinor)}</strong>
									</li>
								))}
							</RowList>
						</section>
					</div>
					<div className="grid min-w-0 gap-5">
						{review && a.recipientId && (
							<RedirectPayment
								id={a.id}
								amountMinor={a.amountMinor}
								recipient={who(a.recipientId)}
								review={review}
								terms={terms}
								today={today}
							/>
						)}

						{canTransfer && (
							<div>
								<h2 className="font-bold">{agreementStatus(a)}</h2>
								<p className="text-ink-muted text-sm">{proposed}</p>
							</div>
						)}
						<SectionHeading>Cómo va</SectionHeading>
						<ol className="grid gap-4">
							{signers.map((p, index) => {
								const mine = p.participantId === me;
								const declined =
									a.closedBy === p.participantId && a.closeReason === "declined" && a.closedAt;
								const label = p.agreedAt
									? mine
										? "Aceptaste"
										: who(p.participantId) + " aceptó"
									: declined
										? mine
											? "Rechazaste"
											: who(p.participantId) + " rechazó"
										: open && !stale
											? mine
												? "Falta tu respuesta"
												: "Falta que " + who(p.participantId) + " responda"
											: who(p.participantId);
								return (
									<AgreementStep
										key={p.participantId}
										step={index + 1}
										title={label}
										done={!!p.agreedAt}
										current={open && !stale && !p.agreedAt}
									>
										{p.agreedAt
											? formatDateTime(p.agreedAt)
											: declined
												? formatDateTime(declined)
												: open && !stale
													? a.payerId && !reversal
														? "Nadie debe transferir antes de que acepten todos."
														: "Solo cambia el saldo si todos aceptan."
													: "Sin respuesta"}
									</AgreementStep>
								);
							})}
							{open && a.payerId && !reversal && !stale && (
								<AgreementStep
									step={signers.length + 1}
									current={needsPayment}
									title={
										a.payerId === me
											? "Confirmas si transferiste"
											: who(a.payerId) + " confirma si transfirió"
									}
								>
									Las deudas solo bajan cuando se confirma el pago.
								</AgreementStep>
							)}
						</ol>
						{!needsPayment && (
							<AgreementResponse
								agreementId={a.id}
								amountMinor={a.amountMinor}
								decisions={decisions}
								kind={a.kind}
								payment={
									a.payerId && a.recipientId
										? `${who(a.payerId)} transferiría ${money} a ${who(a.recipientId)}. Ese pago reduciría cada una de estas deudas.`
										: undefined
								}
								staleReason={staleReason}
								terms={terms}
								version={version}
								waiting={waiting}
							/>
						)}
						{undoable && (
							<div className="mt-4 max-w-prose">
								<p className="text-ink-muted">
									Para deshacer el acuerdo, todas las personas tienen que volver a aceptar. Los
									pagos reales registrados se mantienen.
								</p>
								{reversalToken ? (
									<div className="mt-3">
										<ProposeAgreement
											amountMinor={a.amountMinor}
											kind="reversal"
											recipient={a.recipientId ? who(a.recipientId) : undefined}
											others={participants
												.filter((p) => p.participantId !== me)
												.map((p) => who(p.participantId))}
											participants={participantNames(
												participants.map((p) => p.participantId),
												me,
												who,
											)}
											reversesId={a.id}
											terms={terms.map((t) => ({ ...t, change: `Vuelve a sumar ${money}` }))}
											token={reversalToken}
										/>
									</div>
								) : (
									<p className="text-ink-muted mt-1">
										{lines.some((line) => line.reserved)
											? "Uno de estos gastos tiene otra propuesta en curso. Cuando se resuelva podrás volver a revisar el acuerdo."
											: "Por ahora no se puede proponer deshacer este acuerdo."}
									</p>
								)}
							</div>
						)}
						{related && (
							<Link
								href={`/settlements/${encodeURIComponent(related)}`}
								className="text-accent-strong mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
							>
								{reversal
									? "Ver acuerdo original"
									: a.reversedAt
										? "Ver reversa"
										: "Ver solicitud de reversa"}
							</Link>
						)}
					</div>
				</div>
			</Page>
		</HouseholdMain>
	);
}
