import type { Metadata } from "next";
import { Page } from "@/components/layout/page";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { ButtonLink } from "@/components/ui/button";
import { HeroAmount } from "@/components/ui/panel";
import { notFound, redirect } from "next/navigation";
import { DraftActions } from "@/components/expenses/draft-actions";
import { DraftBillNote } from "@/components/expenses/draft-bill-note";
import { draftEditedLabel } from "@/components/expenses/draft-labels";
import { DraftSummary } from "@/components/expenses/draft-summary";
import { EmptyState } from "@/components/ui/empty-state";
import { requireHouseholdPage } from "@/lib/auth/page";
import { findDraftBill } from "@/lib/db/bill-links";
import { findExpenseDraft } from "@/lib/db/expense-drafts";
import { listExpenseKinds } from "@/lib/db/expense-kinds";
import { findExpenseById } from "@/lib/db/expenses";
import { findActiveParticipants } from "@/lib/db/participants";
import { reviewExpenseDraft } from "@/lib/services/expense-drafts";

import { formatExpenseDate, formatMoney } from "@/lib/util/format";
import { participantNames } from "@/lib/util/participant-names";

export const metadata: Metadata = { title: "Revisar borrador" };

export default async function ExpenseDraftPage({ params }: { params: Promise<{ id: string }> }) {
	const { actor, membership } = await requireHouseholdPage();
	const [found, expenseKinds, members] = await Promise.all([
		findExpenseDraft(actor, (await params).id),
		listExpenseKinds(actor.householdId),
		findActiveParticipants(actor.householdId),
	]);
	if (found.err || expenseKinds.err || members.err)
		throw new Error("Could not load expense draft.");
	if (!found.val) notFound();
	const { draft } = found.val;
	if (draft.publishedExpenseId) {
		const published = await findExpenseById(actor.householdId, draft.publishedExpenseId);
		if (published.err) throw new Error("Could not load published expense.");
		if (published.val) redirect(`/expenses/${published.val.id}`);
	}

	const back = { href: "/expenses/drafts", label: "Volver" };
	if (draft.status === "discarded" || draft.publishedExpenseId)
		return (
			<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
				<Page title={null} back={back}>
					<h1 className="sr-only">
						{draft.publishedExpenseId ? "Borrador publicado" : "Borrador descartado"}
					</h1>
					<div className="mt-6" role={draft.publishedExpenseId ? "alert" : undefined}>
						<EmptyState
							description={
								draft.publishedExpenseId
									? "Este borrador se publicó y después se eliminó el gasto. No se volvió a crear. Consulta con tu casa antes de registrarlo otra vez."
									: `${draft.updatedByName} lo descartó. Sus datos y su comprobante se borraron.`
							}
							illustration="boleta"
							title={
								draft.publishedExpenseId
									? "El gasto publicado se eliminó"
									: "Este borrador ya no existe"
							}
						/>
					</div>
					{draft.publishedExpenseId && (
						<ButtonLink variant="text" href="/expenses/drafts">
							Todos los borradores
						</ButtonLink>
					)}
				</Page>
			</HouseholdMain>
		);

	const [review, bill] = await Promise.all([
		reviewExpenseDraft(draft, actor.householdId),
		findDraftBill(actor.householdId, draft.id),
	]);
	if ("kind" in review || bill.err) throw new Error("Could not review expense draft.");
	const { content } = draft;
	const kind = expenseKinds.val.find((candidate) => candidate.id === content.kindId);
	const names = participantNames([...draft.participants, ...members.val]);
	const payer = names.get(content.paidByParticipantId ?? "");
	const facts = [
		...(kind ? [kind.name] : []),
		...(content.expenseDate ? [formatExpenseDate(content.expenseDate)] : []),
	];
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page title={null} back={back} className="md:-mt-2.5">
				<div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_320px] md:gap-9 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14">
					<div className="min-w-0">
						<h1 className="font-display text-[2.0625rem] leading-[1.08] md:text-[2.875rem]">
							{draft.name ?? "Sin nombre"}
						</h1>
						<p className="text-ink-muted mt-2 text-[.9375rem] md:text-base">
							Borrador
							{draft.visibility === "household"
								? draft.isCreator
									? " compartido con la casa"
									: ` compartido por ${draft.creatorName}`
								: ""}
							. Todavía no cuenta en los saldos.
						</p>
						{content.amountMinor ? (
							<HeroAmount className="my-[18px] text-[2.875rem] leading-none md:text-[2.875rem]">
								{formatMoney(content.amountMinor, content.currency)}
							</HeroAmount>
						) : null}
						{bill.val && <DraftBillNote amountMinor={content.amountMinor} bill={bill.val} />}
						<DraftSummary
							draft={draft}
							names={names}
							viewer={actor.participantId}
							review={review}
						/>
						<p className="text-ink-muted mt-5 text-sm">
							{[...facts, payer ? `Pagó ${payer}` : "Falta indicar quién pagó", content.description]
								.filter(Boolean)
								.join(" · ")}
						</p>
						<p className="text-ink-muted mt-1 text-sm">{draftEditedLabel(draft)}</p>
					</div>
					<DraftActions
						draft={{
							canDiscard: draft.canDiscard,
							creatorName: draft.creatorName,
							id: draft.id,
							isCreator: draft.isCreator,
							version: draft.version,
							visibility: draft.visibility,
						}}
						householdName={membership.householdName}
						ready={review.ready}
						sendEmail={content.sendEmailNotifications}
					/>
				</div>
			</Page>
		</HouseholdMain>
	);
}
