import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import {
	ProductDetail,
	productDescription,
	priceText,
	priceChange,
} from "@/components/expenses/product-history";
import { Page, SectionHeading } from "@/components/layout/page";
import { ChoiceField } from "@/components/ui/choice-field";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Panel } from "@/components/ui/panel";
import { shortExpenseDate } from "@/components/expenses/expense-summary";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { requireHouseholdPage } from "@/lib/auth/page";
import { getProductHistory } from "@/lib/db/product-history";
import { ProductHistoryQuery, type ProductHistory } from "@/lib/types/product-history";
import { formatCount } from "@/lib/util/format";

export const metadata: Metadata = { title: "Productos y precios" };
const path = "/expenses/products";
const textLink =
	"text-accent-strong inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline";

function href(query: ProductHistoryQuery, listPage: number) {
	const params = new URLSearchParams();
	if (query.q) params.set("q", query.q);
	if (query.dateFrom) params.set("dateFrom", query.dateFrom);
	if (query.dateTo) params.set("dateTo", query.dateTo);
	if (query.matchNames) params.set("matchNames", "true");
	if (query.page > 1) params.set("page", String(query.page));
	if (query.source) {
		params.set("expenseId", query.source.expenseId);
		params.set("itemId", query.source.itemId);
		if (listPage > 1) params.set("listPage", String(listPage));
	}
	return params.size ? `${path}?${params}` : path;
}

function SearchForm({ query }: { query: ProductHistoryQuery }) {
	return (
		<Panel className="p-5 md:p-5">
			<form action={path} role="search">
				<div className="flex flex-wrap items-center gap-3">
					<div className="min-w-0 flex-[3_1_260px]">
						<Field
							defaultValue={query.q}
							id="q"
							label="Producto, marca o código"
							maxLength={200}
							name="q"
							placeholder="Ej. Leche entera"
							type="search"
						/>
					</div>
					<div className="min-w-0 flex-[1_1_8.75rem]">
						<Field
							defaultValue={query.dateFrom}
							id="dateFrom"
							className="text-base"
							label="Desde"
							name="dateFrom"
							type="date"
						/>
					</div>
					<div className="min-w-0 flex-[1_1_8.75rem]">
						<Field
							defaultValue={query.dateTo}
							id="dateTo"
							className="text-base"
							label="Hasta"
							name="dateTo"
							type="date"
						/>
					</div>
					<Button type="submit">
						<Search aria-hidden size={18} /> Buscar
					</Button>
				</div>
				<ChoiceField
					id="matchNames"
					label="Agrupar también por nombre"
					defaultChecked={query.matchNames}
					name="matchNames"
					value="true"
					hint="Productos sin código o comercios sin RUT podrían coincidir por error."
				/>
			</form>
		</Panel>
	);
}

function Results({ query, report }: { query: ProductHistoryQuery; report: ProductHistory }) {
	const filtered = query.q || query.dateFrom || query.dateTo || query.matchNames;
	return (
		<>
			<div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 sm:mt-5">
				{report.results.length > 0 ? (
					<SectionHeading>{formatCount(report.total, "resultado", "resultados")}</SectionHeading>
				) : (
					<p role="status" className="sr-only">
						{formatCount(report.total, "resultado", "resultados")}
					</p>
				)}
				{filtered && (
					<Link className={textLink} href={path}>
						Limpiar filtros
					</Link>
				)}
			</div>
			{!report.results.length ? (
				<EmptyState
					illustration="boleta"
					title={
						filtered || report.page > 1 ? "No encontramos productos" : "Todavía no hay productos"
					}
					description={
						filtered || report.page > 1
							? "Prueba con menos palabras, revisa las tildes o cambia las fechas."
							: "Cuando registres un gasto por productos, verás aquí las líneas de la boleta."
					}
					action={
						filtered || report.page > 1 ? undefined : (
							<ButtonLink href="/expenses/new">Agregar gasto</ButtonLink>
						)
					}
				/>
			) : (
				<>
					<p className="text-ink-muted mt-1 text-sm">
						Precio unitario en CLP con la oferta del producto y sin el descuento global.
					</p>
					<ul className="border-line divide-line mt-3 divide-y border-y">
						{report.results.map((item) => (
							<li key={JSON.stringify(item.source)}>
								<Link
									className="group hover:bg-blush grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-[14px] py-3 transition sm:grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)_minmax(0,0.55fr)_auto] sm:px-3 sm:py-4"
									href={href({ ...query, source: item.source, page: 1 }, query.page)}
									prefetch={false}
								>
									<div className="min-w-0">
										<strong className="group-hover:text-accent-strong block [overflow-wrap:anywhere]">
											{item.product?.name ?? item.label}
										</strong>
										<p className="text-ink-muted text-sm">{productDescription(item)}</p>
									</div>
									<div className="text-ink-muted text-sm max-sm:col-start-1 max-sm:row-start-3">
										<p>{item.latest.merchantName ?? item.latest.merchantRut ?? "Sin comercio"}</p>
										<p>
											{shortExpenseDate(item.latest.expenseDate)} ·{" "}
											{formatCount(item.purchaseCount, "compra", "compras")}
										</p>
									</div>
									<div className="max-sm:col-start-1 max-sm:row-start-2 max-sm:flex max-sm:flex-wrap max-sm:items-baseline max-sm:gap-x-3 sm:text-right">
										<strong>{priceText(item.latest.price)}</strong>
										{item.change && (
											<p
												className={
													item.change.direction === "up"
														? "text-danger-strong text-sm font-semibold"
														: item.change.direction === "down"
															? "text-positive text-sm font-semibold"
															: "text-ink-muted text-sm"
												}
											>
												{priceChange(item.change)}
											</p>
										)}
									</div>
									<ChevronRight
										aria-hidden
										className="text-accent-strong max-sm:col-start-2 max-sm:row-span-3 max-sm:row-start-1"
										size={19}
									/>
								</Link>
							</li>
						))}
					</ul>
				</>
			)}
		</>
	);
}

export default async function ProductsPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const { actor } = await requireHouseholdPage();
	const raw = await searchParams;
	const value = (key: string) => (typeof raw[key] === "string" ? raw[key] || undefined : undefined);
	const filters = {
		q: value("q") ?? "",
		dateFrom: value("dateFrom"),
		dateTo: value("dateTo"),
		matchNames: value("matchNames") === "true",
		page: Number(value("page") ?? 1),
	};
	const parsed = ProductHistoryQuery.safeParse({
		...filters,
		source:
			raw.expenseId || raw.itemId
				? { expenseId: value("expenseId"), itemId: value("itemId") }
				: undefined,
	});
	const query: ProductHistoryQuery = parsed.success ? parsed.data : filters;
	const result = parsed.success ? await getProductHistory(actor.householdId, parsed.data) : null;
	const report = result?.ok ? result.val : null;
	const listPage = Number(value("listPage")) || 1;
	const pages = report ? Math.ceil(report.total / report.pageSize) : 0;
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page
				title="Productos y precios"
				back={{
					href: query.source
						? href({ ...query, source: undefined, page: listPage }, listPage)
						: "/expenses",
					label: query.source ? "Volver a los resultados" : "Volver",
				}}
				className="[overflow-wrap:anywhere] md:-mt-2.5 [&_:is(a,summary,input,button)]:scroll-mb-28 lg:[&_:is(a,summary,input,button)]:scroll-mb-4"
			>
				<p className="text-ink-muted -mt-2.5 mb-[18px] text-[.9375rem] md:-mt-6 md:mb-[26px] md:text-base">
					Busca cuánto pagaron antes por lo mismo.
				</p>
				<SearchForm key={JSON.stringify(filters)} query={query} />
				{!parsed.success ? (
					<Notice className="mt-4" tone="danger" role="alert">
						Revisa la búsqueda y las fechas. La fecha final debe ser igual o posterior a la inicial.{" "}
						<Link className={textLink} href={path}>
							Limpiar filtros
						</Link>
					</Notice>
				) : !report ? (
					<Notice tone="danger" role="alert" className="mt-4">
						No pudimos cargar las compras. Vuelve a intentarlo en un momento.
					</Notice>
				) : (
					<>
						{report.truncated && (
							<Notice tone="pending" className="my-3" role="status">
								Historial parcial. Solo incluimos las {report.lineCount} líneas más recientes de
								compras completas. Acota las fechas para ver las anteriores.
							</Notice>
						)}
						{query.source ? (
							report.results.length ? (
								<ProductDetail
									report={report}
									query={query}
									// Other groups mean other pages, both here and in the results.
									toggleNamesHref={href({ ...query, matchNames: !query.matchNames, page: 1 }, 1)}
								/>
							) : (
								<Notice tone="pending" className="mt-4">
									Esta línea ya no figura en los resultados.
								</Notice>
							)
						) : (
							<Results query={query} report={report} />
						)}
						{(pages > 1 || query.page > 1) && (
							<nav
								aria-label="Páginas del historial"
								className="mt-4 flex flex-wrap items-center justify-between gap-3"
							>
								{query.page > 1 && (
									<Link
										className={textLink}
										prefetch={false}
										href={href(
											{ ...query, page: query.page > pages ? 1 : query.page - 1 },
											listPage,
										)}
									>
										Anterior
									</Link>
								)}
								<span className="text-ink-muted text-sm">
									{query.page > pages
										? "Página sin resultados"
										: `Página ${query.page} de ${pages}`}
								</span>
								{query.page < pages && (
									<Link
										className={textLink}
										prefetch={false}
										href={href({ ...query, page: query.page + 1 }, listPage)}
									>
										Siguiente
									</Link>
								)}
							</nav>
						)}
					</>
				)}
			</Page>
		</HouseholdMain>
	);
}
