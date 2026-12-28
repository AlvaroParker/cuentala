import type { ReactNode } from "react";
import Link from "next/link";
import { Disclosure } from "@/components/ui/disclosure";
import type { PersonalDashboardSummary } from "@/lib/types/dashboard";
import { expenseCountLabel, formatMoney } from "@/lib/util/format";

export function PersonalObligations({
	summary,
	children,
}: {
	summary: PersonalDashboardSummary;
	children?: ReactNode;
}) {
	const mixed = summary.debtsByParticipant.some((debt) => debt.unsupportedCurrency);
	return (
		<Disclosure summary={<h2>Deudas por persona</h2>}>
			{mixed && (
				<p className="text-ink-muted text-sm">Solo se incluyen montos en pesos chilenos.</p>
			)}
			{children}
			<dl className="divide-line divide-y">
				{[
					{
						label: "Debes",
						amount: summary.amountOwedMinor,
						href: "/expenses?pending=mine",
						detail: summary.owedExpenseCount
							? expenseCountLabel(summary.owedExpenseCount) +
								(summary.owedExpenseCount === 1 ? " pendiente" : " pendientes")
							: "No debes nada en pesos",
					},
					{
						label: "Te deben",
						amount: summary.amountDueToMeMinor,
						href: `/expenses?payer=${encodeURIComponent(summary.participantId)}&pending=true`,
						detail: summary.dueToMeExpenseCount
							? expenseCountLabel(summary.dueToMeExpenseCount) + " por cobrar"
							: "No tienes reembolsos por cobrar en pesos",
					},
					{
						label: "Tu gasto total",
						amount: summary.expectedSpendMinor,
						detail: "Tu parte de todos los gastos vigentes, pagada o pendiente.",
					},
					{
						label: "Gastado hasta hoy",
						amount: summary.spentSoFarMinor,
						detail:
							"Lo que pagaste por los gastos vigentes, más los reembolsos enviados y menos los recibidos. El saldo a favor cuenta cuando cubre un gasto.",
					},
				].map(({ label, amount, detail, href }) => (
					<div className="flex flex-wrap justify-between gap-x-3 py-3" key={label}>
						<dt className="min-w-0 flex-1">
							{href ? (
								<Link className="inline-grid min-h-11 font-bold hover:underline" href={href}>
									{label}
									<span className="text-ink-muted text-sm font-normal">{detail}</span>
								</Link>
							) : (
								<>
									<strong>{label}</strong>
									<p className="text-ink-muted text-sm">{detail}</p>
								</>
							)}
						</dt>
						<dd className="font-bold">{formatMoney(amount)}</dd>
					</div>
				))}
			</dl>
		</Disclosure>
	);
}
