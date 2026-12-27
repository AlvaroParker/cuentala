import { buttonClassName } from "@/components/ui/button";
import { Disclosure } from "@/components/ui/disclosure";
import { ExternalLink, Paperclip } from "lucide-react";
import type { ExpenseShare } from "@/lib/types/expense";
import type { PreviousPaymentProof } from "@/lib/types/payment-proof";
import { formatDateTime } from "@/lib/util/format";

export function PaymentProofViewer({
	proof,
	share,
}: {
	proof: NonNullable<ExpenseShare["paymentProof"]>;
	share: ExpenseShare;
}) {
	return (
		<a
			title={proof.filename}
			aria-label={`Ver comprobante de pago de ${share.participant.name}`}
			className={buttonClassName({ variant: "text" })}
			href={`/api/expense-shares/${share.id}/proof`}
			rel="noreferrer"
			target="_blank"
		>
			<Paperclip aria-hidden size={17} /> Ver comprobante{" "}
			<span className="sr-only">{proof.filename}</span>
		</a>
	);
}

/** Proofs that were replaced, or whose payment was reopened or recalculated. */
export function PreviousPaymentProofs({
	expenseId,
	proofs,
}: {
	expenseId: string;
	proofs: PreviousPaymentProof[];
}) {
	if (!proofs.length) return null;
	return (
		<Disclosure summary={`Comprobantes anteriores (${proofs.length})`}>
			<ul className="divide-line divide-y">
				{proofs.map((proof) => (
					<li className="flex flex-wrap items-center justify-between gap-3 py-2" key={proof.id}>
						<div className="min-w-0">
							<p className="text-sm font-semibold [overflow-wrap:anywhere]">{proof.filename}</p>
							<p className="text-ink-muted mt-0.5 text-xs">
								{proof.uploadedByName ? `${proof.uploadedByName} · ` : ""}
								{formatDateTime(proof.uploadedAt)}
							</p>
						</div>
						<a
							aria-label={`Ver comprobante anterior ${proof.filename}`}
							className="text-ink-muted hover:text-ink inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-3 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2"
							href={`/api/expenses/${expenseId}/payment-proofs/${proof.id}`}
							rel="noreferrer"
							target="_blank"
						>
							Ver <ExternalLink aria-hidden size={14} />
						</a>
					</li>
				))}
			</ul>
		</Disclosure>
	);
}
