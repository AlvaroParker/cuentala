import { Avatar } from "@/components/ui/avatar";
import { ListRow, RowList } from "@/components/ui/list-row";
import { shortDate } from "@/components/payments/short-date";
import type { TransferSummary } from "@/lib/types/transfer";
import { santiagoDate } from "@/lib/util/calendar";
import { cn } from "@/lib/util/cn";
import { formatMoney } from "@/lib/util/format";
import { withoutDepartureNote } from "@/lib/util/participant-names";

function expensesLabel({ expenseCount, expenseNames, redirectedMinor }: TransferSummary): string {
	if (redirectedMinor) return "Pago por acuerdo";
	if (!expenseCount) return "No paga ningún gasto";
	const others = expenseCount - expenseNames.length;
	return `${expenseNames.join(", ")}${others ? ` y ${others} más` : ""}`;
}

/** What is missing from an older payment, when the app does not know all of it. */
function missingRecord(transfer: TransferSummary): string {
	const { amountMinor, originalAmountMinor, unsupportedCurrency } = transfer;
	if (unsupportedCurrency || originalAmountMinor === undefined) return "";
	if (originalAmountMinor === null) return " · No conservamos el monto original";
	return originalAmountMinor === amountMinor
		? ""
		: ` · Solo conservamos el registro de ${formatMoney(amountMinor)}`;
}

export function TransferList({ transfers }: { transfers: TransferSummary[] }) {
	return (
		<RowList>
			{transfers.map((t) => {
				const {
					counterparty,
					direction,
					creditMinor,
					retiredMinor,
					amountMinor,
					originalAmountMinor,
					unsupportedCurrency,
				} = t;
				const name = counterparty.member
					? counterparty.name
					: withoutDepartureNote(counterparty.name);
				const sent = direction === "sent";
				const voided = !!t.voidedAt;
				const unused = t.unappliedMinor - (creditMinor ?? 0);
				const states = [
					voided && "Anulado",
					t.hasProof && "Con comprobante",
					!counterparty.member && "Ya no está en el hogar",
					!voided &&
						!unsupportedCurrency &&
						!!creditMinor &&
						`${formatMoney(creditMinor)} ${sent ? "a tu favor" : "a favor de " + name}`,
					!voided &&
						!unsupportedCurrency &&
						!!retiredMinor &&
						(retiredMinor === amountMinor ? "Archivado" : `${formatMoney(retiredMinor)} anulados`),
					!voided && !unsupportedCurrency && unused > 0 && `${formatMoney(unused)} sin aplicar`,
				].filter(Boolean);
				return (
					<ListRow
						key={t.id}
						href={`/transfers/${encodeURIComponent(t.id)}`}
						leading={<Avatar participantId={counterparty.id} name={name} />}
						title={sent ? `Le pagaste a ${name}` : `${name} te pagó`}
						description={
							<>
								{t.paidOn
									? shortDate(t.paidOn)
									: `Sin fecha de pago, anotado el ${shortDate(santiagoDate(t.recordedAt))}`}
								{!voided && ` · ${expensesLabel(t)}`}
								{missingRecord(t)}
							</>
						}
						amount={
							<span
								className={cn(voided ? "text-ink-muted line-through" : !sent && "text-positive")}
							>
								{unsupportedCurrency ? (
									"Otra moneda"
								) : (
									<>
										{originalAmountMinor === null && "Al menos "}
										{!sent && !voided && "+"}
										{formatMoney(originalAmountMinor ?? amountMinor)}
									</>
								)}
							</span>
						}
						status={
							states.length ? (
								<span className={!voided && unused > 0 ? "text-pending" : "text-ink-muted"}>
									{states.join(" · ")}
								</span>
							) : undefined
						}
					/>
				);
			})}
		</RowList>
	);
}
