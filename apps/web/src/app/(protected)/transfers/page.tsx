import type { Metadata } from "next";
import { Page } from "@/components/layout/page";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { Button, ButtonLink } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";
import { TransferList } from "@/components/transfers/transfer-list";
import { EmptyState } from "@/components/ui/empty-state";
import { requireHouseholdPage } from "@/lib/auth/page";
import { listTransfers } from "@/lib/db/transfer-history";
import { type TransferListQuery, TransferListQuerySchema } from "@/lib/types/transfer";
import { cn } from "@/lib/util/cn";

export const metadata: Metadata = { title: "Pagos" };

const FILTERS: { empty: string; label: string; value: TransferListQuery["filter"] }[] = [
	{
		empty: "Aquí verás el dinero que transfieras o recibas por gastos de la casa.",
		label: "Todos",
		value: "all",
	},
	{
		empty: "Cuando registres dinero que transferiste, aparecerá aquí.",
		label: "Enviados",
		value: "sent",
	},
	{
		empty: "Cuando alguien registre una transferencia hacia ti, aparecerá aquí.",
		label: "Recibidos",
		value: "received",
	},
];

function listHref(filter: TransferListQuery["filter"], page = 1): string {
	const params = new URLSearchParams();
	if (filter !== "all") params.set("filter", filter);
	if (page > 1) params.set("page", String(page));
	return params.size ? `/transfers?${params}` : "/transfers";
}

export default async function TransfersPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const { actor } = await requireHouseholdPage();
	const query = TransferListQuerySchema.parse(await searchParams);
	const result = await listTransfers(actor, query);
	if (result.err) throw new Error("Could not load payments.");
	const { page, pageSize, total, transfers } = result.val;
	const totalPages = Math.max(1, Math.ceil(total / pageSize));
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page
				title="Pagos"
				back={{ href: "/", label: "Volver" }}
				actions={
					<ButtonLink className="max-md:w-full" href="/transfers/new">
						<Plus aria-hidden size={18} />
						Registrar pago
					</ButtonLink>
				}
			>
				<nav aria-label="Filtrar pagos" className="mb-5">
					<ul className="flex flex-wrap gap-1.5">
						{FILTERS.map(({ label, value }) => (
							<li key={value}>
								<Link
									aria-current={query.filter === value ? "page" : undefined}
									className={cn(
										"inline-flex min-h-11 items-center rounded-full px-[15px] py-2 text-[.9375rem] font-bold active:scale-[.98] md:px-[18px]",
										query.filter === value
											? "bg-ink text-surface hover:bg-accent-strong"
											: "bg-paper-strong hover:bg-blush",
									)}
									href={listHref(value)}
								>
									{label}
								</Link>
							</li>
						))}
					</ul>
				</nav>
				{transfers.length ? (
					<TransferList transfers={transfers} />
				) : total ? (
					<EmptyState
						action={
							<ButtonLink variant="secondary" href={listHref(query.filter)}>
								Ir a la primera página
							</ButtonLink>
						}
						description="Esta página ya no tiene pagos."
						illustration="boleta"
						title="No hay más pagos"
					/>
				) : (
					<EmptyState
						description={FILTERS.find(({ value }) => value === query.filter)!.empty}
						illustration="boleta"
						title="Nada por aquí todavía"
					/>
				)}
				{transfers.length && totalPages > 1 ? (
					<nav
						aria-label="Paginación de pagos"
						className="mt-[22px] flex flex-wrap items-center justify-center gap-4"
					>
						{page > 1 ? (
							<ButtonLink variant="secondary" size="sm" href={listHref(query.filter, page - 1)}>
								Anterior
							</ButtonLink>
						) : (
							<Button disabled size="sm">
								Anterior
							</Button>
						)}
						<span className="text-ink-muted text-[.9375rem]">
							Página {page} de {totalPages}
						</span>
						{page < totalPages ? (
							<ButtonLink variant="secondary" size="sm" href={listHref(query.filter, page + 1)}>
								Siguiente
							</ButtonLink>
						) : (
							<Button disabled size="sm">
								Siguiente
							</Button>
						)}
					</nav>
				) : null}
			</Page>
		</HouseholdMain>
	);
}
