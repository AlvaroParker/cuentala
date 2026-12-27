import type { Metadata } from "next";
import { Page } from "@/components/layout/page";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { ButtonLink } from "@/components/ui/button";
import { IconDisc, ListRow, RowList } from "@/components/ui/list-row";
import { Avatar } from "@/components/ui/avatar";
import { HeroAmount } from "@/components/ui/panel";
import { SplitBar } from "@/components/ui/split-bar";
import { expenseKindIcon } from "@/components/expenses/expense-kind-icon";
import { shortExpenseDate } from "@/components/expenses/expense-summary";
import { readRestorationParticipants } from "@/lib/db/restore-expense";
import { readParticipantNames } from "@/lib/db/participants";
import { getDatabase } from "@/lib/db/bindings";
import { notFound } from "next/navigation";
import { ExpenseHistoryList } from "@/components/expenses/expense-history-list";
import { RestoreExpense } from "@/components/expenses/restore-expense";
import { requireHouseholdPage } from "@/lib/auth/page";
import { getExpenseHistoryView } from "@/lib/services/expense-history";
import { formatMoney } from "@/lib/util/format";

export const metadata: Metadata = { title: "Historial del gasto" };

interface ExpenseHistoryPageProps {
	params: Promise<{ id: string }>;
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ExpenseHistoryPage({
	params,
	searchParams,
}: ExpenseHistoryPageProps) {
	const { actor } = await requireHouseholdPage();
	const { id } = await params;
	const cursor = Number((await searchParams).before);
	const before = Number.isSafeInteger(cursor) && cursor > 0 ? cursor : undefined;
	const result = await getExpenseHistoryView(actor, id, before);
	if (result.err) throw new Error("Could not load expense history.");
	if (!result.val) notFound();
	const { deletedBy, entries, expense, nextBeforeEventId, restoration } = result.val;
	const deleted = expense.deletedAt !== null;
	const parts = deleted ? await deletedParts(actor.householdId, id) : [];
	const meta = `${shortExpenseDate(expense.expenseDate)} · ${actor.participantId === expense.payerId ? "Pagaste tú" : `Pagó ${expense.payerName}`} · ${expense.kindName}`;
	const title = before ? "Historial anterior" : "Historial";
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page
				title={null}
				back={{ href: deleted ? "/expenses/deleted" : `/expenses/${expense.id}`, label: "Volver" }}
				className="md:-mt-2.5"
			>
				<RestoreExpense
					currency={expense.currency}
					currentParticipantId={actor.participantId}
					deletedAt={expense.deletedAt}
					deletedBy={deletedBy}
					expenseId={expense.id}
					expenseName={expense.name}
					review={restoration}
				/>

				<div style={{ maxWidth: 820 }}>
					{deleted && (
						<div className="mb-9">
							<div className="flex items-start gap-3.5">
								<IconDisc icon={expenseKindIcon(expense.kindIconKey)} size={48} tone="blush" />
								<div className="min-w-0">
									<h1 className="font-display text-[2.125rem] leading-[1.08]">{expense.name}</h1>
									<p className="text-ink-muted text-[.9375rem]">{meta}</p>
								</div>
							</div>
							<HeroAmount className="my-[18px] text-[2.875rem] leading-none md:text-[2.875rem]">
								{formatMoney(expense.amountMinor, expense.currency)}
							</HeroAmount>
							<SplitBar variant="thin" currency={expense.currency} parts={parts} />
							<RowList className="mt-2.5 border-t-0">
								{parts.map((part) => (
									<ListRow
										key={part.participantId}
										className="px-0 md:px-0"
										leading={
											<Avatar participantId={part.participantId} name={part.name} size={40} />
										}
										title={part.name + (part.participantId === actor.participantId ? " (tú)" : "")}
										description={
											part.participantId === expense.payerId ? "Pagó la cuenta" : "No cuenta"
										}
										amount={formatMoney(part.amountMinor, expense.currency)}
									/>
								))}
							</RowList>
						</div>
					)}
					{deleted ? (
						<h2 id="history-title" className="font-display mb-4 text-[1.5625rem] md:text-[1.75rem]">
							{title}
						</h2>
					) : (
						<>
							<h1
								id="history-title"
								className="font-display text-[2.0625rem] leading-[1.08] md:text-[2.875rem]"
							>
								{title}
							</h1>
							<p className="text-ink-muted mt-2 mb-[18px] text-[.9375rem] md:mb-[26px] md:text-base">
								{expense.name} · {formatMoney(expense.amountMinor, expense.currency)} · {meta}. Lo
								más reciente primero.
							</p>
						</>
					)}
					<section aria-labelledby="history-title">
						{entries.length ? (
							<ExpenseHistoryList nested={deleted} entries={entries} />
						) : (
							<p className="text-ink-muted text-sm leading-6">
								{before
									? "No hay cambios más antiguos."
									: "Este gasto no tiene cambios registrados todavía."}
							</p>
						)}
						{before || nextBeforeEventId ? (
							<nav aria-label="Paginación del historial" className="mt-2 flex flex-wrap gap-2">
								{before ? (
									<ButtonLink variant="text" href={`/expenses/${expense.id}/history`}>
										Cambios más recientes
									</ButtonLink>
								) : null}
								{nextBeforeEventId ? (
									<ButtonLink
										arrow
										variant="text"
										className="ml-auto"
										href={`/expenses/${expense.id}/history?before=${nextBeforeEventId}`}
									>
										Cambios más antiguos
									</ButtonLink>
								) : null}
							</nav>
						) : null}
					</section>
				</div>
			</Page>
		</HouseholdMain>
	);
}

async function deletedParts(householdId: string, id: string) {
	const db = getDatabase();
	const [shares, roster] = await Promise.all([
		readRestorationParticipants(db, householdId, id),
		readParticipantNames(db, householdId),
	]);
	// Match the household order used by the colour key, including former members.
	const order = new Map([...roster.participants.keys()].map((id, index) => [id, index]));
	return shares
		.sort((a, b) => (order.get(a.id) ?? order.size) - (order.get(b.id) ?? order.size))
		.flatMap(({ id, shareMinor }) =>
			shareMinor === null
				? []
				: [
						{
							participantId: id,
							name: roster.participants.get(id) ?? "Sin dato",
							amountMinor: shareMinor,
						},
					],
		);
}
