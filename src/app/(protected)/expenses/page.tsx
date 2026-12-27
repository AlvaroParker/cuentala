import type { Metadata } from "next";
import { FilePenLine, Plus, Tag, Trash2 } from "lucide-react";
import { Page } from "@/components/layout/page";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { Button, ButtonLink } from "@/components/ui/button";
import { requireHouseholdPage } from "@/lib/auth/page";
import { expensePreview } from "@/components/expenses/expense-summary";
import { ExpenseFilters } from "@/components/expenses/expense-filters";
import { ExpenseBrowser } from "@/components/expenses/expense-browser";
import { ExpenseNotice } from "@/components/expenses/expense-notice";
import { countExpenseDrafts } from "@/lib/db/expense-drafts";
import { listExpenseKinds } from "@/lib/db/expense-kinds";
import { listExpenses } from "@/lib/db/expenses";
import { getDatabase } from "@/lib/db/bindings";
import { readParticipantNames } from "@/lib/db/participants";
import { type ExpenseQuery, ExpenseQuerySchema } from "@/lib/types/expense";

import "./read-only.css";

export const metadata: Metadata = { title: "Gastos" };

interface ExpensesPageProps {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function pageHref(query: ExpenseQuery, page: number) {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(query))
		if (value !== undefined) params.set(key, String(value));
	params.set("page", String(page));
	return `/expenses?${params}`;
}

export default async function ExpensesPage({ searchParams }: ExpensesPageProps) {
	const { actor } = await requireHouseholdPage();
	const raw = await searchParams;
	const flat = Object.fromEntries(
		Object.entries(raw).flatMap(([key, value]) =>
			typeof value === "string" ? [[key, value]] : [],
		),
	);
	const parsed = ExpenseQuerySchema.safeParse(flat);
	const query = parsed.success ? parsed.data : ExpenseQuerySchema.parse({});
	const [result, roster, expenseKinds, draftCount] = await Promise.all([
		listExpenses(query, {
			currentParticipantId: actor.participantId,
			includeChipCounts: true,
			includeItemized: true,
			householdId: actor.householdId,
		}),
		readParticipantNames(getDatabase(), actor.householdId),
		listExpenseKinds(actor.householdId),
		countExpenseDrafts(actor),
	]);
	if (result.err || expenseKinds.err || draftCount.err) throw new Error("Could not load expenses.");
	const totalPages = Math.max(1, Math.ceil(result.val.total / result.val.pageSize));

	const { page, total } = result.val;
	const participants = Array.from(roster.participants, ([id, name]) => ({ id, name })).filter(
		({ id }) => !roster.inactiveIds.has(id) || id === query.payer,
	);
	const expenses = result.val.expenses.map((expense) =>
		expensePreview(expense, roster.participants, actor.participantId),
	);
	const filtered = Boolean(query.q || query.payer || query.kind || query.dateFrom || query.dateTo);
	return (
		<HouseholdMain
			className="expense-reader"
			accountId={actor.userId}
			householdId={actor.householdId}
		>
			<Page
				title="Gastos"
				actions={
					<ButtonLink className="hidden md:inline-flex" href="/expenses/new">
						<Plus aria-hidden size={18} />
						Agregar gasto
					</ButtonLink>
				}
			>
				{raw.aviso === "eliminado" && <ExpenseNotice kind="eliminado" />}
				<ExpenseFilters
					canFilterMyPending
					counts={result.val.counts}
					viewer={actor.participantId}
					expenseKinds={expenseKinds.val}
					participants={participants}
					query={query}
				/>
				<ExpenseBrowser
					viewer={actor.participantId}
					expenses={expenses}
					total={total}
					personal={!filtered && query.pending === "mine"}
					filtered={filtered || query.pending !== undefined || page > 1}
				>
					{totalPages > 1 || page > 1 ? (
						<nav
							aria-label="Paginación de gastos"
							className="my-5 flex flex-wrap items-center justify-center gap-4 text-[.9375rem]"
						>
							{page > 1 ? (
								<ButtonLink variant="secondary" size="sm" href={pageHref(query, page - 1)}>
									Anterior
								</ButtonLink>
							) : (
								<Button variant="secondary" size="sm" disabled>
									Anterior
								</Button>
							)}
							<span className="text-ink-muted">
								Página {page} de {totalPages}
							</span>
							{page < totalPages ? (
								<ButtonLink variant="secondary" size="sm" href={pageHref(query, page + 1)}>
									Siguiente
								</ButtonLink>
							) : (
								<Button variant="secondary" size="sm" disabled>
									Siguiente
								</Button>
							)}
						</nav>
					) : null}
					<nav
						aria-label="Más opciones de gastos"
						className="border-line flex flex-wrap gap-x-5 gap-y-1 border-t pt-2"
					>
						<ButtonLink href="/expenses/drafts" variant="text">
							<FilePenLine aria-hidden size={17} />
							Borradores{draftCount.val > 0 ? ` (${draftCount.val})` : ""}
						</ButtonLink>
						<ButtonLink href="/expenses/products" prefetch={false} variant="text">
							<Tag aria-hidden size={17} />
							Productos y precios
						</ButtonLink>
						<ButtonLink href="/expenses/deleted" aria-label="Gastos eliminados" variant="text">
							<Trash2 aria-hidden size={17} />
							Eliminados
						</ButtonLink>
					</nav>
				</ExpenseBrowser>
			</Page>
		</HouseholdMain>
	);
}
