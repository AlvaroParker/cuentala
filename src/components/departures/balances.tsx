import Link from "next/link";
import { formerParty, nameOf, rowName, type Names, linkStyle } from "@/components/departures/parts";
import { TransferForm } from "@/components/departures/transfer-form";
import { SectionHeading } from "@/components/layout/page";
import { Disclosure } from "@/components/ui/disclosure";
import { Avatar } from "@/components/ui/avatar";
import { Panel } from "@/components/ui/panel";
import { RowList } from "@/components/ui/list-row";
import { shortDate } from "@/components/payments/short-date";
import { BRAND } from "@/lib/const/brand";
import { Badge } from "@/components/ui/badge";
import type { DepartureAccounts, AccountLine } from "@/lib/types/departure";
import { expenseCountLabel, formatMoney as money } from "@/lib/util/format";

interface BalancesProps {
	linksExpenses: boolean;
	names: Names;
	accounts: DepartureAccounts;
	departureOn: string | null;
}

const sum = (lines: AccountLine[]) =>
	lines.reduce((total, { remainingMinor }) => total + remainingMinor, 0);

const isForeign = ({ currency }: AccountLine) => currency !== "CLP";

/** Former members can record their own payments only, and only in pesos. */
export function FormerPayments({
	accounts,
	names,
	maxDay,
}: Pick<BalancesProps, "accounts" | "names"> & { maxDay: string }) {
	const open = accounts.lines.filter((line) => line.remainingMinor > 0);
	const debts = Map.groupBy(
		open.filter((line) => line.debtorId === names.subjectId),
		(line) => line.creditorId,
	);
	return (
		<>
			{Array.from(debts, ([id, lines]) => {
				const name = nameOf(names, id);
				const inactive = formerParty(names, id);
				const mixed = open.some(
					(line) => isForeign(line) && (line.debtorId === id || line.creditorId === id),
				);
				return (
					<Panel key={id}>
						<SectionHeading>Pagarle a {rowName(names, id)}</SectionHeading>
						{inactive && <p className="text-ink-muted mt-1 text-sm">{inactive}</p>}
						{mixed ? (
							<p className="text-pending mt-3">
								No se puede registrar una transferencia aquí mientras haya gastos pendientes en otra
								moneda entre ustedes.
							</p>
						) : (
							<>
								<TransferForm
									availableMinor={accounts.transfers
										.filter(
											({ creditorId, debtorId }) =>
												creditorId === id && debtorId === names.subjectId,
										)
										.reduce((total, { unappliedMinor }) => total + unappliedMinor, 0)}
									maxDay={maxDay}
									owedMinor={sum(lines)}
									participantId={names.subjectId}
									recipient={{ id, name }}
								/>
								<p className="text-ink-muted mt-3 text-center text-sm">
									{BRAND.name} no mueve plata.
								</p>
							</>
						)}
					</Panel>
				);
			})}
		</>
	);
}

/** What is open with each person. Opposite directions are listed apart and never netted. */
export function Balances({ departureOn, linksExpenses, names, accounts }: BalancesProps) {
	const { subjectId, viewerId } = names;
	const own = subjectId === viewerId;
	const open = accounts.lines.filter(({ remainingMinor }) => remainingMinor > 0);
	const directions = [
		{
			mine: "debtorId",
			other: "creditorId",
			title: own ? "Debes" : "Debe",
			tone: "text-danger",
		},
		{
			mine: "creditorId",
			other: "debtorId",
			title: own ? "Te deben" : "Le deben",
			tone: "text-positive-strong",
		},
	] as const;
	return (
		<section aria-labelledby="balances-title" className="min-w-0">
			<SectionHeading id="balances-title">Lo pendiente</SectionHeading>
			{open.length === 0 ? (
				<p className="text-ink-muted mt-2 max-w-prose">
					{own ? "No debes nada y nadie te debe." : "No debe nada y nadie le debe."} Si falta una
					cuenta por llegar o un ajuste, propónelo más abajo.
				</p>
			) : (
				<div className="mt-2 grid gap-2">
					{directions.map(({ mine, other, title, tone }) => {
						const lines = open.filter((line) => line[mine] === subjectId);
						if (!lines.length) return null;
						const pesos = lines.filter((line) => !isForeign(line));
						// Amounts in different currencies are never added up.
						const groups = Map.groupBy(lines, (line) => `${line[other]}\n${line.currency}`);
						return (
							<div key={mine}>
								{new Set(pesos.map((line) => line[other])).size > 1 && (
									<h3 className="flex flex-wrap justify-between gap-x-2 py-2 font-bold">
										<span>{title}</span>
										<strong className={tone}>{money(sum(pesos))}</strong>
									</h3>
								)}
								<RowList>
									{Array.from(groups, ([key, owed]) => {
										const { [other]: id, currency } = owed[0];
										const debtor = owed[0].debtorId,
											creditor = owed[0].creditorId;
										const label =
											debtor === viewerId ? (
												<>Le debes a {rowName(names, creditor)}</>
											) : creditor === viewerId ? (
												<>{rowName(names, debtor)} te debe</>
											) : (
												<>
													{rowName(names, debtor)} le debe a {rowName(names, creditor)}
												</>
											);
										const person = id === viewerId ? subjectId : id;
										const inactive = formerParty(names, id);
										return (
											<li key={key} className="py-2">
												<Disclosure
													className="border-none"
													summary={
														<span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
															<Avatar
																size={42}
																name={nameOf(names, person)}
																participantId={person}
															/>
															<span className="min-w-0 flex-1 basis-[min(8rem,calc(100%-54px))]">
																{label}
																<span className="text-ink-muted block text-sm font-normal">
																	{inactive && <span className="block">{inactive}</span>}
																	{owed.length === 1
																		? `${owed[0].name} · ${shortDate(owed[0].expenseDate)}`
																		: expenseCountLabel(owed.length)}
																</span>
															</span>
															<strong
																className={
																	creditor === viewerId
																		? "text-positive"
																		: debtor === viewerId
																			? "text-danger"
																			: "text-ink"
																}
															>
																{money(sum(owed), currency)}
															</strong>
														</span>
													}
												>
													<ul className="divide-line divide-y text-sm">
														{owed.map((line) => (
															<Line
																key={line.shareId}
																departureOn={departureOn}
																line={line}
																linked={linksExpenses}
																shareLabel={line.debtorId === viewerId ? "Tu parte" : "Su parte"}
															/>
														))}
													</ul>
												</Disclosure>
											</li>
										);
									})}
								</RowList>
							</div>
						);
					})}
				</div>
			)}
			{open.some(isForeign) ? (
				<p className="text-ink-muted mt-3 max-w-prose">
					Los totales solo suman pesos chilenos. Los gastos en otra moneda se muestran aparte, con
					su monto original.
				</p>
			) : null}
			{linksExpenses && own && open.length ? (
				<p className="text-ink-muted mt-3">
					Mientras estés en la casa, paga y registra desde{" "}
					<Link className={linkStyle} href="/">
						tu resumen
					</Link>
					.
				</p>
			) : null}
		</section>
	);
}

function Line({
	departureOn,
	line,
	linked,
	shareLabel,
}: {
	departureOn: string | null;
	line: AccountLine;
	linked: boolean;
	shareLabel: string;
}) {
	const { currency } = line;
	return (
		<li className="flex flex-wrap items-start justify-between gap-x-4 py-3">
			<div className="min-w-0 flex-1 basis-40">
				{linked ? (
					<Link
						className="decoration-line-strong hover:decoration-accent font-semibold underline underline-offset-4"
						href={`/expenses/${encodeURIComponent(line.expenseId)}`}
						prefetch={false}
					>
						{line.name}
					</Link>
				) : (
					<p className="font-semibold">{line.name}</p>
				)}
				<p className="text-ink-muted">
					{shortDate(line.expenseDate)} · Total {money(line.totalMinor, currency)} · {shareLabel}{" "}
					{money(line.shareMinor, currency)}
					{line.paidMinor > 0 ? ` · Pagado ${money(line.paidMinor, currency)}` : ""}
					{line.settledMinor > 0
						? ` · Descontado por un acuerdo ${money(line.settledMinor, currency)}`
						: ""}
				</p>
				{line.chargeId ? (
					<Badge className="mt-1">Acordado en la salida</Badge>
				) : departureOn && line.expenseDate > departureOn ? (
					<Badge className="mt-1" tone="pending">
						Posterior a la salida
					</Badge>
				) : null}
			</div>
			<span className="font-semibold tabular-nums">{money(line.remainingMinor, currency)}</span>
		</li>
	);
}
