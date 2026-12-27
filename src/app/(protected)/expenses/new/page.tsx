import type { Metadata } from "next";
import { Page } from "@/components/layout/page";
import { notFound } from "next/navigation";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { requireHouseholdPage } from "@/lib/auth/page";

import { listExpenseKinds } from "@/lib/db/expense-kinds";
import { findActiveParticipants } from "@/lib/db/participants";
import { readPresetCatalog } from "@/lib/db/split-presets";

export const metadata: Metadata = { title: "Agregar gasto" };

export default async function NewExpensePage() {
	const { actor } = await requireHouseholdPage();
	const [participants, expenseKinds, presets] = await Promise.all([
		findActiveParticipants(actor.householdId),
		listExpenseKinds(actor.householdId),
		readPresetCatalog(actor),
	]);
	if (participants.err || expenseKinds.err || expenseKinds.val.length === 0) notFound();
	const defaultDate = new Intl.DateTimeFormat("en-CA", {
		timeZone: "America/Santiago",
	}).format(new Date());
	return (
		<main>
			<Page task title="Agregar gasto" back={{ href: "/expenses", label: "Volver" }}>
				<ExpenseForm
					defaultDate={defaultDate}
					viewerId={actor.participantId}
					expenseKinds={expenseKinds.val}
					participants={participants.val}
					presets={presets.ok ? presets.val : null}
				/>
			</Page>
		</main>
	);
}
