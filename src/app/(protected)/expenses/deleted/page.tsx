import type { Metadata } from "next";
import { Page } from "@/components/layout/page";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { ButtonLink } from "@/components/ui/button";
import { redirect } from "next/navigation";
import { DeletedExpenseList } from "@/components/expenses/deleted-expense-list";
import { EmptyState } from "@/components/ui/empty-state";
import { requireHouseholdPage } from "@/lib/auth/page";
import { listDeletedExpenses } from "@/lib/services/expense-history";

export const metadata: Metadata = { title: "Gastos eliminados" };

interface DeletedExpensesPageProps {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DeletedExpensesPage({ searchParams }: DeletedExpensesPageProps) {
	const { actor } = await requireHouseholdPage();
	const requested = Number((await searchParams).page);
	const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
	const result = await listDeletedExpenses(actor, page);
	if (result.err) throw new Error("Could not load deleted expenses.");
	const { deletedBy, expenses, total, totalPages } = result.val;
	// Restoring the last expense of the last page leaves that page empty.
	if (page > totalPages) redirect(`/expenses/deleted?page=${totalPages}`);
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page
				back={{ href: "/expenses", label: "Volver" }}
				title="Gastos eliminados"
				className="md:-mt-2.5"
			>
				{expenses.length > 0 && (
					<p className="text-ink-muted -mt-2.5 mb-[18px] text-[.9375rem] md:-mt-6 md:mb-[26px] md:text-base">
						No cuentan en los saldos. Puedes restaurarlos.
					</p>
				)}
				{expenses.length ? (
					<DeletedExpenseList
						viewer={actor.participantId}
						deletedBy={deletedBy}
						expenses={expenses}
					/>
				) : (
					<EmptyState
						action={
							<ButtonLink variant="secondary" href="/expenses?pending=all">
								Ver los gastos
							</ButtonLink>
						}
						description="Si alguien de la casa elimina un gasto, podrás revisarlo y restaurarlo desde aquí."
						illustration="boleta"
						title="No hay gastos eliminados"
					/>
				)}
				{totalPages > 1 ? (
					<nav
						aria-label="Paginación de gastos eliminados"
						className="mt-6 flex flex-wrap items-center justify-between gap-4"
					>
						<span className="text-ink-muted text-sm">
							Página {page} de {totalPages} · {total} gastos
						</span>
						<div className="flex flex-wrap gap-2">
							{page > 1 ? (
								<ButtonLink
									variant="secondary"
									size="sm"
									href={`/expenses/deleted?page=${page - 1}`}
								>
									Anterior
								</ButtonLink>
							) : null}
							{page < totalPages ? (
								<ButtonLink
									variant="secondary"
									size="sm"
									href={`/expenses/deleted?page=${page + 1}`}
								>
									Siguiente
								</ButtonLink>
							) : null}
						</div>
					</nav>
				) : null}
			</Page>
		</HouseholdMain>
	);
}
