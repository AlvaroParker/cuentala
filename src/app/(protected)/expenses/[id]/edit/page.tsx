import type { Metadata } from "next";
import { Page } from "@/components/layout/page";
import { notFound } from "next/navigation";
import { requireHouseholdPage } from "@/lib/auth/page";
import { DEFAULT_CURRENCY } from "@/lib/const/currencies";

import { canManageHousehold } from "@/lib/const/roles";
import { DeleteExpenseButton } from "@/components/expenses/delete-expense-button";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { listExpenseKinds } from "@/lib/db/expense-kinds";
import { findExpenseForReview } from "@/lib/db/expenses";
import { findAvailablePayersForExpense, findParticipantsForExpense } from "@/lib/db/participants";
import { readPresetCatalog } from "@/lib/db/split-presets";
import { expenseFacts } from "@/lib/util/expense-review";
import { participantNames } from "@/lib/util/participant-names";

export const metadata: Metadata = { title: "Editar gasto" };

export default async function EditExpensePage({ params }: { params: Promise<{ id: string }> }) {
	const { actor, membership } = await requireHouseholdPage();
	const id = (await params).id;
	const [expense, participants, payers, expenseKinds, presets] = await Promise.all([
		findExpenseForReview(actor.householdId, id, undefined, actor.participantId),
		findParticipantsForExpense(actor.householdId, id),
		findAvailablePayersForExpense(actor.householdId, id),
		listExpenseKinds(actor.householdId),
		readPresetCatalog(actor),
	]);
	if (expense.err || participants.err || payers.err || expenseKinds.err)
		throw new Error("Could not load expense editor.");
	if (!expense.val) notFound();
	const supported = expense.val.currency === DEFAULT_CURRENCY;
	return (
		<main>
			<Page
				task
				title="Editar gasto"
				back={{ href: `/expenses/${id}`, label: "Volver" }}
				actions={
					supported ? (
						<DeleteExpenseButton
							expenseId={id}
							householdName={membership.householdName}
							initial={{
								before: expenseFacts(
									expense.val,
									participantNames([...payers.val, ...participants.val]),
								),
								version: expense.val.version!,
							}}
							key={id}
						/>
					) : null
				}
			>
				{supported ? (
					<ExpenseForm
						canEditFinancials={canManageHousehold(actor.householdRole)}
						defaultDate={expense.val.expenseDate}
						expense={expense.val}
						viewerId={actor.participantId}
						expenseKinds={expenseKinds.val}
						householdName={membership.householdName}
						key={id}
						participants={participants.val}
						payers={payers.val}
						presets={presets.ok ? presets.val : null}
					/>
				) : (
					<p className="text-ink-muted leading-relaxed [overflow-wrap:anywhere]">
						<strong>{expense.val.name}</strong> se registró en {expense.val.currency}. Solo puedes
						editar o eliminar gastos en pesos chilenos (CLP). Pide a quien administra la instalación
						que revise la moneda original.
					</p>
				)}
			</Page>
		</main>
	);
}
