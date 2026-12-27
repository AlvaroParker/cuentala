import type { Metadata } from "next";
import { History, Pencil, ReceiptText } from "lucide-react";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { Page, SectionHeading } from "@/components/layout/page";
import { IconDisc } from "@/components/ui/list-row";
import { ButtonLink } from "@/components/ui/button";
import { SplitBar } from "@/components/ui/split-bar";
import { DeleteExpenseButton } from "@/components/expenses/delete-expense-button";
import { ExpenseHeading, splitParts } from "@/components/expenses/expense-summary";
import { ExpenseNotice } from "@/components/expenses/expense-notice";
import { DEFAULT_CURRENCY } from "@/lib/const/currencies";
import { expenseFacts } from "@/lib/util/expense-review";
import { notFound } from "next/navigation";
import { getPageContext, requireHouseholdPage } from "@/lib/auth/page";
import { ReimbursementList } from "@/components/expenses/reimbursement-list";
import { ItemizedReceipt } from "@/components/expenses/itemized-receipt";
import { ReceiptField } from "@/components/expenses/receipt-field";
import { ReceiptViewer } from "@/components/expenses/receipt-viewer";
import { findExpenseById, findExpenseForReview } from "@/lib/db/expenses";
import { findBankTransferDetails } from "@/lib/db/bank-accounts";
import { getDatabase } from "@/lib/db/bindings";
import { readParticipantNames } from "@/lib/db/participants";
import { findAppliedTransferProofs } from "@/lib/db/reimbursements";
import { findUnappliedMoney } from "@/lib/db/transfer-history";
import { santiagoDate } from "@/lib/util/calendar";
import { formatDateTime, formatExpenseDate } from "@/lib/util/format";
import { buildReceiptBreakdown } from "@/lib/util/receipt-breakdown";

import "../read-only.css";

interface ExpenseDetailPageProps {
	params: Promise<{ id: string }>;
	searchParams: Promise<{ aviso?: string | string[] }>;
}

export async function generateMetadata({ params }: ExpenseDetailPageProps): Promise<Metadata> {
	const context = await getPageContext();
	if (context.kind !== "household") return { title: "Gasto" };
	const result = await findExpenseById(context.actor.householdId, (await params).id);
	return { title: result.ok && result.val ? result.val.name : "Gasto" };
}

export default async function ExpenseDetailPage({ params, searchParams }: ExpenseDetailPageProps) {
	const { actor, membership } = await requireHouseholdPage();
	const { aviso } = await searchParams;
	const result = await findExpenseForReview(
		actor.householdId,
		(await params).id,
		undefined,
		actor.participantId,
	);
	if (result.err) throw new Error("Could not load expense.");
	if (!result.val) notFound();
	const expense = result.val;
	const [bankTransferDetails, unapplied, roster, transferProofs] = await Promise.all([
		findBankTransferDetails(actor.householdId, expense.payer.id),
		findUnappliedMoney(actor),
		readParticipantNames(getDatabase(), actor.householdId),
		findAppliedTransferProofs(actor, expense.id),
	]);
	if (bankTransferDetails.err) throw new Error("Could not load bank transfer details.");
	if (unapplied.err || transferProofs.err) throw new Error("Could not load transfers.");
	const breakdown = expense.itemization
		? buildReceiptBreakdown({
				roster,
				expense,
				itemization: expense.itemization,
				viewerParticipantId: actor.participantId,
			})
		: null;
	const names = roster.participants;
	const participantNames = Object.fromEntries(
		expense.shares.map(({ participant }) => [participant.id, names.get(participant.id)!]),
	);
	const payerName = names.get(expense.payer.id)!;

	const named = {
		...expense,
		payer: { ...expense.payer, name: payerName },
		shares: expense.shares.map((share) => ({
			...share,
			participant: { ...share.participant, name: participantNames[share.participant.id] },
		})),
	};
	const heading = (
		<>
			<ExpenseHeading expense={named} viewer={actor.participantId} />
			{expense.description && <p className="text-ink-muted mb-4">{expense.description}</p>}
		</>
	);
	const source = [expense.merchantName, expense.folio ? `N.º ${expense.folio}` : null]
		.filter(Boolean)
		.join(" · ");
	const creator = roster.actors.get(expense.createdByUserId);
	return (
		<HouseholdMain
			className="expense-reader"
			accountId={actor.userId}
			householdId={actor.householdId}
		>
			<Page title={null} back={{ href: "/expenses", label: "Volver" }}>
				{(aviso === "anotado" || aviso === "corregido") && <ExpenseNotice kind={aviso} />}
				{breakdown && (
					<div className="mb-9">
						{heading}
						<SplitBar currency={expense.currency} parts={splitParts(named.shares)} />
						<ItemizedReceipt
							breakdown={breakdown}
							currency={expense.currency}
							source={source || null}
						/>
					</div>
				)}
				<ReimbursementList
					amountMinor={expense.amountMinor}
					currency={expense.currency}
					currentUser={{ participantId: actor.participantId }}
					expenseId={expense.id}
					initialShares={expense.shares}
					itemized={breakdown !== null}
					participantNames={participantNames}
					payeeBankTransferDetails={bankTransferDetails.val}
					payeeName={payerName}
					previousProofs={expense.previousPaymentProofs ?? []}
					splitMode={expense.splitMode}
					transferProofs={transferProofs.val}
					unapplied={unapplied.val[expense.payer.id]}
					heading={breakdown ? null : heading}
					actions={
						<>
							<div className="flex flex-wrap gap-3">
								<ButtonLink variant="secondary" size="sm" href={`/expenses/${expense.id}/edit`}>
									<Pencil aria-hidden size={17} />
									Editar
								</ButtonLink>
								<ButtonLink variant="secondary" size="sm" href={`/expenses/${expense.id}/history`}>
									<History aria-hidden size={17} />
									Historial
								</ButtonLink>
								{expense.currency === DEFAULT_CURRENCY && (
									<DeleteExpenseButton
										expenseId={expense.id}
										householdName={membership.householdName}
										initial={{ before: expenseFacts(expense, names), version: expense.version! }}
										key={expense.id}
									/>
								)}
							</div>
							<p className="text-ink-muted text-sm">
								{creator ? `Lo anotó ${creator} el ` : "Creado el "}
								<time dateTime={expense.createdAt} title={formatDateTime(expense.createdAt)}>
									{formatExpenseDate(santiagoDate(expense.createdAt))}
								</time>
								.
							</p>
						</>
					}
				>
					<section className="mt-8 grid min-w-0 gap-2.5">
						<SectionHeading>Boleta</SectionHeading>
						<div className="flex min-w-0 items-center gap-3">
							<IconDisc icon={ReceiptText} tone="blush" />
							<div className="min-w-0">
								{expense.receiptFilename && <p className="font-bold">{expense.receiptFilename}</p>}
								<p className="text-ink-muted text-sm">
									{source && !breakdown && <span className="block">Comercio: {source}</span>}
									{expense.hasReceipt
										? "Todos en la casa pueden verla."
										: "Este gasto todavía no tiene boleta."}
								</p>
							</div>
						</div>
						<div className="flex flex-wrap items-start gap-x-5">
							{expense.hasReceipt && expense.receiptFilename && (
								<ReceiptViewer expenseId={expense.id} filename={expense.receiptFilename} />
							)}
							<ReceiptField expenseId={expense.id} receipt={expense.reviewedReceipt ?? null} />
						</div>
					</section>
				</ReimbursementList>
			</Page>
		</HouseholdMain>
	);
}
