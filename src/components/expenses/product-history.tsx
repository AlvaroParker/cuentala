import { Disclosure } from "@/components/ui/disclosure";
import { shortExpenseDate } from "./expense-summary";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type {
	ProductHistory,
	ProductHistoryQuery,
	ProductSummary,
} from "@/lib/types/product-history";
import { formatCount, formatMoney } from "@/lib/util/format";
import {
	formatPackage,
	formatQuantity,
	referenceUnit,
	unitLabel,
} from "@/lib/util/product-measure";

export function priceText(price: ProductSummary["latest"]["price"]) {
	if (!price) return "Sin precio unitario";
	return `${price.approximate ? "≈ " : ""}${formatMoney(price.minor)} por ${price.unit === "un" ? "unidad" : price.unit === "l" ? "litro" : unitLabel(price.unit)}`;
}

export function priceChange(change: NonNullable<ProductSummary["change"]>) {
	if (change.direction === "same") return "Sin cambio";
	const magnitude = change.percentMagnitude
		? change.percentMagnitude.toLocaleString("es-CL")
		: "menos de 0,1";
	return `${change.direction === "up" ? "Subió" : "Bajó"} ${magnitude} %`;
}

export function productDescription({ product, match }: ProductSummary, identifierOnly = false) {
	if (!product) return "Solo etiqueta de la boleta";
	const identifier = {
		gtin: `Código de barras ${product.gtin}`,
		merchant_code: `Código de tienda ${product.merchantCode}`,
		suggested_name: "Sugerencia por nombre",
		suggested_code: `Código ${product.merchantCode} · Comercio sugerido`,
		individual: "Línea sin agrupar",
	}[match];
	if (identifierOnly) return identifier;
	return [product.brand, formatPackage(product), identifier].filter(Boolean).join(" · ");
}

function MerchantPrices({
	report,
	toggleNamesHref,
}: {
	report: ProductHistory;
	toggleNamesHref: string;
}) {
	// Only call an exact price the lowest when every shop is accounted for.
	const prices = report.merchants.map((shop) => shop.latest.price);
	const compare =
		!report.truncated &&
		!report.unassignedPurchases &&
		report.merchantCount === prices.length &&
		prices.length > 1 &&
		prices.every((price) => price && !price.approximate && price.unit === prices[0]?.unit);
	const lowest = compare ? Math.min(...prices.map((price) => price!.minor)) : null;
	return (
		<section aria-labelledby="shops">
			<h2 className="text-[1.0625rem] font-bold" id="shops">
				Último precio por comercio
			</h2>
			{report.merchants.length > 0 && (
				<>
					<ul className="divide-line border-line mt-1 divide-y border-t">
						{report.merchants.map(({ latest, purchaseCount, match }) => (
							<li
								className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 py-3 md:px-2.5"
								key={latest.expenseId}
							>
								<div>
									<strong>{latest.merchantName ?? latest.merchantRut}</strong>
									<p className="text-ink-muted text-sm">
										{[
											shortExpenseDate(latest.expenseDate),
											match === "suggested_name"
												? "Sugerencia por nombre"
												: latest.merchantName && latest.merchantRut,
											purchaseCount > 1 && formatCount(purchaseCount, "compra", "compras"),
										]
											.filter(Boolean)
											.join(" · ")}
									</p>
								</div>
								<div className="text-right">
									<strong>{priceText(latest.price)}</strong>
									{latest.price?.minor === lowest &&
										prices.some((price) => price && price.minor !== lowest) && (
											<p className="text-positive text-sm font-semibold">El más bajo</p>
										)}
								</div>
							</li>
						))}
					</ul>
				</>
			)}
			{report.lines.length > 0 && (
				<Disclosure
					open={report.page > 1 || undefined}
					className="border-line border-b"
					summary={
						report.results[0].purchaseCount === 1
							? "Ver la compra"
							: `Ver las ${report.results[0].purchaseCount} compras`
					}
				>
					<LineHistory lines={report.lines} />
				</Disclosure>
			)}
			{/* This search option changes both product groups and merchants. Keep it available in both states. */}
			<div className="mt-3 text-sm">
				<p className="text-ink-muted text-pretty" id="names-warning">
					La comparación por nombre se aplica a toda la búsqueda. Productos sin código o comercios
					sin RUT podrían coincidir por error.
				</p>
				<Link
					aria-describedby="names-warning"
					className="text-accent-strong inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline"
					href={toggleNamesHref}
					prefetch={false}
					scroll={false}
				>
					{report.matchNames ? "Dejar de comparar por nombre" : "Comparar también por nombre"}
				</Link>
			</div>

			{report.merchants.length > 0 && (
				<p className="text-ink-muted text-sm">
					Las fechas pueden variar. Un RUT puede incluir varias sucursales.
				</p>
			)}
			{report.merchantCount > report.merchants.length && (
				<p className="text-ink-muted mt-2 text-sm">
					Se muestran los 10 comercios más recientes de {report.merchantCount}.
				</p>
			)}
			{report.unassignedPurchases > 0 && (
				<p className="text-ink-muted mt-2 text-sm">
					{formatCount(report.unassignedPurchases, "compra fuera", "compras fuera")} de la
					comparación por falta de precio o de datos del comercio.
				</p>
			)}
		</section>
	);
}

function LineHistory({ lines }: { lines: ProductHistory["lines"] }) {
	return (
		<section aria-labelledby="purchases">
			<h2 className="text-[1.0625rem] font-bold" id="purchases">
				Líneas de las boletas
			</h2>
			<ol className="border-line divide-line mt-3 divide-y border-y">
				{lines.map((line) => {
					const p = line.product;
					return (
						<li className="py-4" key={JSON.stringify([line.expenseId, line.id])}>
							<div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
								<strong>{shortExpenseDate(line.expenseDate)}</strong>
								<strong>{priceText(line.price)}</strong>
							</div>
							<p className="mt-1">{line.merchantName ?? line.merchantRut ?? "Sin comercio"}</p>
							<p className="text-ink-muted mt-2 text-sm">
								{line.label} · {(p && formatQuantity(p)) || "Cantidad desconocida"}
								{p && formatPackage(p) ? ` de ${formatPackage(p)}` : ""}
							</p>
							{p?.unitPriceMinor != null && p.quantityUnit && (
								<p className="text-ink-muted text-sm">
									Precio impreso por{" "}
									{p.quantityUnit === "un" ? "unidad" : unitLabel(referenceUnit(p.quantityUnit))} ·{" "}
									{formatMoney(p.unitPriceMinor)}
								</p>
							)}
							<p className="mt-2 text-sm">
								{line.originalAmountMinor != null && (
									<>
										Original {formatMoney(line.originalAmountMinor)} − oferta{" "}
										{formatMoney(line.lineDiscountMinor ?? 0)} ·{" "}
									</>
								)}
								<strong>Neto {formatMoney(line.netAmountMinor)}</strong>
								{line.discountMinor > 0 && (
									<>
										{" "}
										− descuento global {formatMoney(line.discountMinor)} · Total final{" "}
										{formatMoney(line.finalAmountMinor)}
									</>
								)}
							</p>
							<Link
								className="text-accent-strong mt-1 inline-flex min-h-11 max-w-full items-center gap-2 text-sm font-semibold hover:underline"
								href={`/expenses/${line.expenseId}`}
								prefetch={false}
							>
								Ver gasto «{line.expenseName}»{" "}
								<ArrowUpRight aria-hidden className="shrink-0" size={16} />
							</Link>
						</li>
					);
				})}
			</ol>
		</section>
	);
}

export function ProductDetail({
	report,
	query,
	toggleNamesHref,
}: {
	report: ProductHistory;
	query: ProductHistoryQuery;
	/** The same product and filters, with the opposite choice about names. */
	toggleNamesHref: string;
}) {
	const [item] = report.results;
	const { latest, previousDayPurchase: previous, change } = item;
	const filters = [
		query.q && `«${query.q}»`,
		query.dateFrom && `desde el ${shortExpenseDate(query.dateFrom)}`,
		query.dateTo && `hasta el ${shortExpenseDate(query.dateTo)}`,
	]
		.filter(Boolean)
		.join(" ");
	return (
		<>
			<header className="mt-[30px] mb-[18px] flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0">
					<h2 className="font-display text-[1.5625rem] leading-[1.08] md:text-[1.75rem]">
						{[
							item.product?.name ?? item.label,
							item.product?.brand,
							item.product && formatPackage(item.product),
						]
							.filter(Boolean)
							.join(" ")}
					</h2>
					<p className="text-ink-muted text-[.9375rem]">{productDescription(item, true)}</p>
				</div>
				<div className="min-w-0 md:text-right">
					<p className="text-2xl font-bold tabular-nums">{priceText(latest.price)}</p>
					{change && previous ? (
						<>
							<strong
								className={
									change.direction === "down"
										? "text-positive"
										: change.direction === "up"
											? "text-danger-strong"
											: "text-ink"
								}
							>
								{priceChange(change)} desde el {shortExpenseDate(previous.expenseDate)}
							</strong>
						</>
					) : (
						<p className="text-ink-muted text-sm">
							{!latest.price
								? !item.product?.quantityMilli
									? "Falta la cantidad para calcular el precio."
									: "No hay un precio calculable para esta compra."
								: !previous
									? "Se necesitan compras en días distintos para comparar."
									: "Falta un precio comparable en la compra anterior."}
						</p>
					)}
				</div>
			</header>
			<MerchantPrices report={report} toggleNamesHref={toggleNamesHref} />
			<p className="text-ink-muted mt-4 max-w-prose text-sm text-pretty">
				Comparamos el neto en CLP, con la oferta del producto y antes del descuento global.
			</p>
			<Disclosure className="mt-4" summary="Cómo se calculan los precios">
				<div className="grid gap-2 pb-3">
					{filters && (
						<p className="text-ink-muted mt-1 text-sm">
							Solo coincidencias de la búsqueda {filters}
						</p>
					)}
					<p className="text-ink-muted text-sm">
						{formatCount(item.purchaseCount, "compra", "compras")} en{" "}
						{formatCount(item.purchaseDays, "día", "días")}
						{item.purchaseDays > 1 && ` desde el ${shortExpenseDate(item.firstDate)}`}
					</p>
					<p className="text-ink-muted text-sm">
						Última compra · {shortExpenseDate(latest.expenseDate)} ·{" "}
						{latest.merchantName ?? latest.merchantRut ?? "Sin comercio"}
					</p>
					{previous && change && (
						<p className="text-ink-muted text-sm">
							Antes {priceText(previous.price)}
							{previous.merchantName && ` en ${previous.merchantName}`}.
						</p>
					)}
					<p>
						Cada gasto cuenta una vez. Sumamos el neto de las líneas que coinciden y lo dividimos
						por su contenido total. Convertimos gramos a kg y mililitros a litros. Sin tamaño de
						envase usamos la unidad comprada.
					</p>
					<p>
						Comparamos la última compra con la de la fecha anterior. Si hay varias en el día, usamos
						la última registrada. El signo ≈ indica pesos redondeados. El cambio usa los valores sin
						redondear.
					</p>
					<p>
						El código de barras identifica el producto entre tiendas. El código interno solo vale en
						el mismo comercio. Separamos marcas, formatos y unidades incompatibles. Una línea
						antigua con solo la etiqueta queda aparte. Sin cantidad o con neto cero no calculamos
						precio. El precio impreso se muestra por separado.
					</p>
				</div>
			</Disclosure>
		</>
	);
}
