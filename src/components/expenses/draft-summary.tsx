import { ArrowRight, ExternalLink, FileCheck2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Notice } from "@/components/ui/notice";
import { SplitBar } from "@/components/ui/split-bar";
import Link from "next/link";
import { draftReceiptUrl } from "@/lib/api/expense-drafts";
import {
	type DraftErrors,
	type ExpenseDraft,
	type ExpenseDraftReview,
	expenseDraftPath,
} from "@/lib/types/expense-draft";
import { formatMoney } from "@/lib/util/format";
import { summarizeProduct } from "@/lib/util/product-measure";
import { isCharge } from "@/lib/util/receipt-lines";

/** Where the editor shows each problem. Anything else opens the editor at the top. */
const editorAnchors: Record<string, string> = {
	amountMinor: "amountMinor",
	description: "description",
	expenseDate: "expenseDate",
	folio: "folio",
	initialPaidParticipantIds: "initialPaidParticipantIds",
	itemization: "itemization",
	kindId: "kindId",
	merchantName: "merchantName",
	merchantRut: "merchantRut",
	name: "name",
	paidByParticipantId: "paidByParticipantId",
	participantIds: "participantIds",
	receiptType: "receiptType",
	shareAllocations: "shareAllocations",
	splitMode: "splitMode",
};

const splitLabels = {
	custom: "Montos distintos",
	equal: "Partes iguales",
	open: "Cuenta abierta: cada persona puede ajustar su parte después",
};

function MissingData({ draftId, errors }: { draftId: string; errors: DraftErrors }) {
	const problems = Object.entries(errors).flatMap(([field, messages]) =>
		messages.map((message) => ({ field, message })),
	);
	return (
		<ul className="divide-line divide-y">
			{problems.map(({ field, message }) => (
				<li key={`${field}-${message}`}>
					<Link
						className="group hover:bg-blush flex min-h-[68px] flex-wrap items-center gap-3 rounded-[14px] px-1 py-3 font-bold md:min-h-[70px] md:px-2.5"
						href={`${expenseDraftPath(draftId)}/edit${editorAnchors[field] ? `#${editorAnchors[field]}` : ""}`}
					>
						<span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{message}</span>
						<span className="text-[.9375rem]">Completar</span>
						<ArrowRight
							aria-hidden
							className="text-ink-faint group-hover:text-accent-strong shrink-0 transition"
							size={17}
						/>
					</Link>
				</li>
			))}
		</ul>
	);
}

function SplitPreview({
	viewer,
	draft,
	names,
	review,
}: {
	draft: ExpenseDraft;
	names: ReadonlyMap<string, string>;
	viewer?: string;
	review: Extract<ExpenseDraftReview, { ready: true }>;
}) {
	const payerId = draft.content.paidByParticipantId;
	const parts = review.shares.map(({ participant, shareAmountMinor }) => ({
		participantId: participant.id,
		amountMinor: shareAmountMinor,
		name: names.get(participant.id) ?? participant.name,
	}));
	return (
		<>
			<div className="mb-2 flex flex-wrap items-baseline gap-x-2">
				<h2 id="review-title" className="text-[.9375rem] font-bold">
					Así quedará dividido
				</h2>
				<p className="text-ink-muted text-sm">
					<span aria-hidden>· </span>
					{draft.content.itemization ? "Por productos" : splitLabels[draft.content.splitMode]}
				</p>
			</div>
			<SplitBar parts={parts} currency={draft.content.currency} />
			<ul className="border-line divide-line mt-2 divide-y border-b">
				{review.shares.map((share, i) => {
					const { participantId, name, amountMinor } = parts[i];
					const paid = participantId === payerId;
					return (
						<li
							key={participantId}
							className="flex min-h-[66px] items-center gap-3 py-3 [overflow-wrap:anywhere]"
						>
							<Avatar participantId={participantId} name={name} size={40} />
							<div className="min-w-0 flex-1">
								<strong>
									{name}
									{participantId === viewer ? " (tú)" : ""}
								</strong>
								<p
									className={`text-sm leading-[1.35] font-semibold ${paid || !amountMinor ? "text-ink-muted" : share.status === "paid" ? "text-positive" : "text-pending"}`}
								>
									{paid
										? "Pagó la cuenta"
										: !amountMinor
											? "Sin monto asignado"
											: share.status === "paid"
												? "Ya pagó su parte"
												: "Quedará pendiente"}
								</p>
							</div>
							<strong className="max-w-[45%] text-right text-[1.0625rem]">
								{formatMoney(amountMinor)}
							</strong>
						</li>
					);
				})}
			</ul>
		</>
	);
}

function ReceiptLines({
	draft,
	names,
}: {
	draft: ExpenseDraft;
	names: ReadonlyMap<string, string>;
}) {
	const { itemization } = draft.content;
	if (!itemization || itemization.items.length === 0) return null;
	return (
		<section aria-labelledby="lines-title">
			<h2
				className="font-display text-[1.5625rem] leading-[1.08] md:text-[1.75rem]"
				id="lines-title"
			>
				Líneas de la boleta
			</h2>
			{draft.content.merchantName ? (
				<p className="text-ink-muted mt-1 text-sm [overflow-wrap:anywhere]">
					{draft.content.merchantName}
				</p>
			) : null}
			<ul className="divide-line border-line mt-3 divide-y border-y">
				{itemization.items.map((item, index) => (
					<li
						className="flex items-start justify-between gap-4 py-3 text-sm"
						key={item.id ?? index}
					>
						<span className="min-w-0">
							<span className="block font-medium [overflow-wrap:anywhere]">
								{item.label || "Línea sin nombre"}
							</span>
							<span className="text-ink-muted block text-sm leading-5 [overflow-wrap:anywhere]">
								{isCharge(item) ? "Cargo · " : null}
								{(item.participantIds ?? draft.content.participantIds)
									.map((id) => names.get(id) ?? "Persona no disponible")
									.join(", ") || "Nadie asignado"}
							</span>
							{item.originalAmountMinor !== undefined || item.lineDiscountMinor != null ? (
								<span className="text-ink-muted block text-sm leading-5">
									Precio{" "}
									{item.originalAmountMinor == null
										? "sin indicar"
										: formatMoney(item.originalAmountMinor)}
									, descuento{" "}
									{item.lineDiscountMinor == null
										? "sin indicar"
										: formatMoney(item.lineDiscountMinor)}
								</span>
							) : null}
							{!isCharge(item) && summarizeProduct(item.product) ? (
								<span className="text-ink-muted block text-sm leading-5 [overflow-wrap:anywhere]">
									{summarizeProduct(item.product)}
								</span>
							) : null}
						</span>
						<span className="max-w-[45%] font-bold [overflow-wrap:anywhere] tabular-nums">
							{item.netAmountMinor === null ? "Sin monto" : formatMoney(item.netAmountMinor)}
						</span>
					</li>
				))}
				{itemization.discountMinor ? (
					<li className="flex justify-between gap-4 py-3 text-sm">
						<span>Descuento de la boleta</span>
						<span className="tabular-nums">−{formatMoney(itemization.discountMinor)}</span>
					</li>
				) : null}
			</ul>
		</section>
	);
}

export function DraftSummary({
	header,
	actions,
	children,
	viewer,
	draft,
	names,
	review,
}: {
	draft: ExpenseDraft;
	names: ReadonlyMap<string, string>;
	viewer?: string;
	review: ExpenseDraftReview;
	header?: React.ReactNode;
	actions?: React.ReactNode;
	children?: React.ReactNode;
}) {
	return (
		<div className="grid min-w-0 items-start gap-8 md:grid-cols-[minmax(0,1fr)_320px] md:grid-rows-[auto_1fr] md:gap-x-9 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-x-14">
			<div className="min-w-0">
				{header}
				<section aria-labelledby="review-title">
					{review.ready ? (
						<SplitPreview draft={draft} names={names} viewer={viewer} review={review} />
					) : (
						<>
							<Notice className="mt-[22px]" tone="pending">
								<h2 id="review-title" className="font-bold">
									Falta completar
								</h2>
							</Notice>
							<div className="border-line border-y">
								<MissingData draftId={draft.id} errors={review.errors} />
							</div>
						</>
					)}

					{review.ready && draft.content.initialPaidParticipantIds.length > 0 ? (
						<p className="text-ink-muted mt-3 text-sm leading-6">
							Al publicar, cada parte marcada como pagada registrará una transferencia nueva. Si ya
							anotaste un pago,{" "}
							<Link
								className="text-accent-strong font-semibold underline underline-offset-2"
								href={`${expenseDraftPath(draft.id)}/edit#initialPaidParticipantIds`}
							>
								quita la marca
							</Link>{" "}
							para evitar duplicarlo. El saldo a favor se descuenta automáticamente.
						</p>
					) : null}
				</section>
			</div>
			<div className="min-w-0 md:col-start-2 md:row-span-2 md:row-start-1">{actions}</div>
			<div className="grid min-w-0 gap-6 md:col-start-1">
				<ReceiptLines draft={draft} names={names} />
				<section aria-labelledby="receipt-title">
					<h2
						className="font-display text-[1.5625rem] leading-[1.08] md:text-[1.75rem]"
						id="receipt-title"
					>
						Boleta
					</h2>
					{draft.content.merchantName ? (
						<p className="mt-1 text-sm [overflow-wrap:anywhere]">
							Comercio: {draft.content.merchantName}
						</p>
					) : null}
					{draft.content.merchantRut || draft.content.receiptType || draft.content.folio ? (
						<dl className="mt-3 grid gap-1 text-sm [overflow-wrap:anywhere]">
							{[
								["RUT del comercio", draft.content.merchantRut],
								["Tipo de documento", draft.content.receiptType],
								["Folio", draft.content.folio],
							].map(
								([label, value]) =>
									value && (
										<div className="flex flex-wrap gap-x-2" key={label}>
											<dt className="text-ink-muted">{label}</dt>
											<dd className="min-w-0 font-medium">{value}</dd>
										</div>
									),
							)}
						</dl>
					) : null}
					{draft.receipt ? (
						<a
							className="text-accent-strong mt-1 inline-flex min-h-11 max-w-full items-center gap-2 text-sm font-semibold"
							href={draftReceiptUrl(draft.id)}
							rel="noreferrer"
							target="_blank"
						>
							<FileCheck2 aria-hidden className="shrink-0" size={18} />
							<span className="min-w-0 [overflow-wrap:anywhere]">Ver {draft.receipt.filename}</span>
							<ExternalLink aria-hidden className="shrink-0" size={14} />
						</a>
					) : (
						<p className="text-ink-muted mt-1 text-sm leading-6">
							Sin boleta. Es opcional y puedes adjuntarla al{" "}
							<Link
								className="text-accent-strong font-semibold underline underline-offset-2"
								href={`${expenseDraftPath(draft.id)}/edit#receipt`}
							>
								editar el borrador
							</Link>
							.
						</p>
					)}
				</section>
				<div className="min-w-0">{children}</div>
			</div>
		</div>
	);
}
