import Link from "next/link";
import { SectionHeading } from "@/components/layout/page";
import { ListRow, RowList } from "@/components/ui/list-row";
import type { Agreement } from "@/lib/db/settlements";
import { formatDateTime, formatMoney } from "@/lib/util/format";

/** Open, but the debts changed since it was proposed. Anyone in it can close it. */
export function isStale(a: Agreement) {
	return !a.appliedAt && !a.closedAt && !!a.blocker;
}

export function agreementStatus(a: Agreement) {
	if (a.payerId) {
		if (a.reversedAt) return "Acuerdo de pago deshecho";
		if (a.appliedAt && a.kind === "offset") return "Pago por acuerdo registrado";
		if (a.kind === "offset" && a.approvedAt && a.closedAt)
			return "Acuerdo cerrado sin ajustar deudas";
		if (a.kind === "offset" && a.approvedAt && !a.closedAt) return "Falta revisar el pago";
	}
	if (a.reversedAt) return "Compensación deshecha";
	if (a.appliedAt) return a.kind === "offset" ? "Compensación aplicada" : "Reversa aplicada";
	if (a.closeReason === "declined") return "Propuesta rechazada";
	if (a.closeReason === "withdrawn") return "Propuesta retirada";
	if (a.blocker || a.closeReason === "outdated") return "Propuesta desactualizada";
	return a.agreedAt ? "Faltan respuestas" : "Falta tu respuesta";
}

export function RedirectSummary({
	agreement: a,
	who,
	viewerId,
}: {
	agreement: Agreement;
	who: (id: string) => string;
	viewerId: string;
}) {
	if (!a.payerId || !a.recipientId) return null;
	const payer = who(a.payerId);
	const recipient = who(a.recipientId);
	const reversal = a.kind === "reversal";
	return (
		<div className="mt-2 grid gap-1">
			<p className="sr-only">
				Una transferencia de {formatMoney(a.amountMinor)} de {payer} a {recipient}
			</p>
			{reversal ? (
				<p>
					{a.appliedAt
						? `Se conservó la transferencia y las deudas volvieron a aumentar el ${formatDateTime(a.appliedAt)}`
						: a.closedAt
							? "Se cerró esta solicitud sin modificar las deudas."
							: "La transferencia se conserva. Las deudas solo vuelven a aumentar si todos aceptan la reversa."}
				</p>
			) : a.appliedAt ? (
				<p>
					El pago redujo cada deuda en {formatMoney(a.amountMinor)} el {formatDateTime(a.appliedAt)}
				</p>
			) : a.closedAt ? (
				<p>
					Se cerró el {formatDateTime(a.closedAt)} sin reducir las deudas.{" "}
					{a.paymentDecision === "unapplied" &&
						"La transferencia se guardó sin aplicarla a los gastos."}
					{a.paymentDecision === "recorded" &&
						"El pago ya estaba registrado. Se conservó sin cambios."}
					{a.paymentDecision === "not_sent" &&
						"La persona que iba a pagar indicó que no envió el dinero."}
				</p>
			) : a.approvedAt ? (
				<p className="text-pending-strong">
					{a.blocker
						? "Las deudas cambiaron. No hagas la transferencia."
						: "Todos aceptaron. Aún no se descontó nada."}{" "}
					{a.payerId === viewerId
						? "Revisa si ya pagaste antes de transferir dinero."
						: `Falta que ${payer} confirme si pagó.`}
				</p>
			) : (
				<p>
					{a.blocker
						? "Esta propuesta ya no se puede aplicar."
						: "Esperen a que todos acepten antes de transferir dinero."}{" "}
					Ningún saldo cambió.
				</p>
			)}
			{a.paymentId && (
				<Link
					className="text-accent-strong inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
					prefetch={false}
					href={`/transfers/${encodeURIComponent(a.paymentId)}`}
				>
					Ver transferencia
				</Link>
			)}
		</div>
	);
}

export function AgreementHistory({
	agreements,
	names,
	viewerId,
}: {
	agreements: Agreement[];
	names: ReadonlyMap<string, string>;
	viewerId: string;
}) {
	if (!agreements.length) return null;
	const name = (id: string) => names.get(id) ?? "Exintegrante";
	return (
		<section aria-labelledby="agreements" className="mt-9">
			<SectionHeading id="agreements">Tus acuerdos</SectionHeading>
			<RowList className="mt-2">
				{agreements.map((a) => {
					const amount = formatMoney(a.amountMinor);
					const status = agreementStatus(a);
					const transfer =
						a.payerId && a.recipientId
							? a.payerId === viewerId
								? "Tú le pagas a " + name(a.recipientId)
								: a.recipientId === viewerId
									? name(a.payerId) + " te paga"
									: name(a.payerId) + " le paga a " + name(a.recipientId)
							: null;
					const label =
						a.kind === "reversal"
							? "Solicitud para deshacer un acuerdo"
							: (transfer ?? "Compensación de");
					return (
						<ListRow
							key={a.id}
							href={"/settlements/" + encodeURIComponent(a.id)}
							chevron
							title={label + " " + amount}
							description={
								<>
									{formatDateTime(a.proposedAt)} · {status}
									{isStale(a) ? " · Ya no se puede aceptar" : ""}
								</>
							}
							status={
								status === "Falta tu respuesta" ? (
									<span className="text-pending">Por responder</span>
								) : undefined
							}
						/>
					);
				})}
			</RowList>
		</section>
	);
}
