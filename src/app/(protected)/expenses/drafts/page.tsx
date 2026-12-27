import type { Metadata } from "next";
import { Page } from "@/components/layout/page";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { ButtonLink } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { DraftList } from "@/components/expenses/draft-list";
import { requireHouseholdPage } from "@/lib/auth/page";
import { listExpenseDrafts } from "@/lib/db/expense-drafts";

export const metadata: Metadata = { title: "Borradores" };

export default async function ExpenseDraftsPage() {
	const { actor } = await requireHouseholdPage();
	const drafts = await listExpenseDrafts(actor);
	if (drafts.err) throw new Error("Could not load expense drafts.");
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page title={null} className="md:-mt-2.5" back={{ href: "/expenses", label: "Volver" }}>
				<header className="mb-[18px] flex flex-wrap items-center justify-between gap-3 md:mb-[26px]">
					<div className="min-w-0">
						<h1 className="font-display text-[2.0625rem] leading-[1.08] md:text-[2.875rem]">
							Borradores
						</h1>
						<p className="text-ink-muted mt-2 text-[.9375rem] md:text-base">
							No cuentan en los saldos hasta que los publiques.
						</p>
					</div>
					{drafts.val.length > 0 && (
						<ButtonLink href="/expenses/new" className="max-md:w-full">
							<Plus size={18} aria-hidden />
							Agregar gasto
						</ButtonLink>
					)}
				</header>
				<DraftList drafts={drafts.val} />
			</Page>
		</HouseholdMain>
	);
}
