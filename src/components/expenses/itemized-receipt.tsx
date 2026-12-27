"use client";

import { ArrowDown, ArrowUp, CircleAlert } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Panel } from "@/components/ui/panel";
import { Avatar } from "@/components/ui/avatar";
import { SectionHeading } from "@/components/layout/page";
import { Disclosure } from "@/components/ui/disclosure";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/util/cn";
import { formatMoney } from "@/lib/util/format";
import {
	derivePrices,
	formatDerivedPrices,
	formatPackage,
	formatQuantity,
	referenceUnit,
	unitLabel,
} from "@/lib/util/product-measure";
import type { ReceiptBreakdown, ReceiptLine, ReceiptPerson } from "@/lib/util/receipt-breakdown";

/** Longer receipts start shortened, so totals and the attachment stay within reach. */
const SHORT_LIST_LENGTH = 12;
const SHORTEN_FROM_LENGTH = 16;

const listFormatter = new Intl.ListFormat("es-CL", { type: "conjunction" });

// Let each row wrap when a longer price or larger type no longer fits next to the name.
const rowGrid = "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1";
const rowAmount =
	"ml-auto min-w-0 text-right font-bold [overflow-wrap:anywhere] tabular-nums @min-[20rem]/line:min-w-[4.75rem]";

/** Jumps land on these blocks, which take focus so reading continues from there. */
const jumpTarget =
	"focus-visible:outline-accent scroll-mt-4 focus-visible:outline-2 focus-visible:outline-offset-4";

function isLongList(lines: ReceiptLine[]): boolean {
	return lines.length >= SHORTEN_FROM_LENGTH;
}

interface ItemizedReceiptProps {
	breakdown: ReceiptBreakdown;
	currency: string;
	/** Merchant and document number, when they were recorded. */
	source: string | null;
}

/** "40 productos y 1 cargo", from how many lines there are and how many of them are charges. */
function countItems(count: number, chargeCount: number): string {
	const products = count - chargeCount;
	// The non-breaking space keeps each number with its noun when the line wraps.
	return [
		...(products ? [`${products}\u00a0${products === 1 ? "producto" : "productos"}`] : []),
		...(chargeCount ? [`${chargeCount}\u00a0${chargeCount === 1 ? "cargo" : "cargos"}`] : []),
	].join(" y ");
}

function countCharges(breakdown: ReceiptBreakdown): number {
	return breakdown.lines.filter((line) => line.isCharge).length;
}

function personLabel(person: ReceiptPerson): string {
	return person.isViewer ? `${person.name} (tú)` : person.name;
}

function describeSharing(line: ReceiptLine): string {
	if (line.hasMissingShares) return "División incompleta";
	const people = line.shares.map((share) => share.person);
	if (people.length === 1) return people[0].isViewer ? "Solo tú" : `Solo ${people[0].shortName}`;
	if (people.length <= 3) return listFormatter.format(people.map((person) => person.shortName));
	return `Entre ${people.length} personas`;
}

/** Pesos have no cents, so some shares of an uneven product carry one more than the others. */
function describeRounding(line: ReceiptLine, currency: string): string | null {
	if (line.hasMissingShares || line.finalMinor % line.shares.length === 0) return null;
	const amounts = line.shares.map((share) => share.amountMinor);
	const most = Math.max(...amounts);
	if (
		most - Math.min(...amounts) !== 1 ||
		amounts.reduce((sum, amount) => sum + amount, 0) !== line.finalMinor
	)
		return null;
	const count = amounts.filter((amount) => amount === most).length;
	const extra = formatMoney(1, currency);
	return `${formatMoney(line.finalMinor, currency)} no se divide exacto: ${
		count === 1 ? "una persona lleva" : `${count} personas llevan`
	} ${extra}\u00a0más.`;
}

export function ItemizedReceipt({ breakdown, currency, source }: ItemizedReceiptProps) {
	const id = useId();
	const [view, setView] = useState<"whole" | "mine">("whole");
	const tabsRef = useRef<HTMLDivElement>(null);
	const viewer = breakdown.people.find((person) => person.isViewer);
	const hasOwnView = Boolean(viewer?.itemCount) && breakdown.people.length > 1;
	const tabs = [
		{ label: "Lo tuyo", totalMinor: viewer?.totalMinor ?? 0, value: "mine" },
		{ label: "Toda la compra", totalMinor: breakdown.totalMinor, value: "whole" },
	] as const;

	function moveBetweenTabs(event: KeyboardEvent) {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const next = {
			ArrowLeft: view === "whole" ? "mine" : "whole",
			ArrowRight: view === "whole" ? "mine" : "whole",
			End: "whole",
			Home: "mine",
		}[event.key] as typeof view | undefined;
		if (!next) return;
		event.preventDefault();
		setView(next);
		tabsRef.current?.querySelector<HTMLElement>(`[data-view="${next}"]`)?.focus();
	}

	return (
		<section
			aria-labelledby={`${id}-title`}
			className={cn("mt-5 min-w-0", jumpTarget)}
			id="detalle"
			tabIndex={-1}
		>
			<h2 className="sr-only" id={`${id}-title`}>
				Detalle de la compra
			</h2>

			{hasOwnView ? (
				<div
					aria-label="Qué parte del detalle ver"
					className="bg-paper-strong mb-3.5 grid w-fit max-w-full grid-cols-2 gap-1 rounded-[26px] p-1 max-[299px]:grid-cols-1"
					onKeyDown={moveBetweenTabs}
					ref={tabsRef}
					role="tablist"
				>
					{tabs.map((tab) => {
						const selected = view === tab.value;
						return (
							<button
								aria-controls={`${id}-${tab.value}`}
								aria-selected={selected}
								className={cn(
									"min-h-11 min-w-0 rounded-full px-5 py-2 text-[.9375rem] font-bold [overflow-wrap:anywhere] active:scale-[.98]",
									selected ? "bg-ink text-surface" : "hover:bg-blush text-ink",
								)}
								data-view={tab.value}
								id={`${id}-${tab.value}-tab`}
								key={tab.value}
								onClick={() => setView(tab.value)}
								role="tab"
								tabIndex={selected ? 0 : -1}
								type="button"
							>
								<span className="block">{tab.label}</span>
								<span className="sr-only">{formatMoney(tab.totalMinor, currency)}</span>
							</button>
						);
					})}
				</div>
			) : viewer?.itemCount || !breakdown.reconciles ? null : (
				<p className="text-ink-muted mt-3 text-sm">
					Ningún producto de esta compra se dividió contigo.
				</p>
			)}

			<div
				aria-labelledby={hasOwnView ? `${id}-whole-tab` : undefined}
				hidden={hasOwnView && view !== "whole"}
				id={`${id}-whole`}
				role={hasOwnView ? "tabpanel" : undefined}
			>
				<WholePurchase breakdown={breakdown} currency={currency} source={source} />
			</div>
			{hasOwnView && viewer ? (
				<div
					aria-labelledby={`${id}-mine-tab`}
					className="focus-visible:outline-accent rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4"
					hidden={view !== "mine"}
					id={`${id}-mine`}
					role="tabpanel"
					tabIndex={0}
				>
					<OwnShare breakdown={breakdown} currency={currency} viewer={viewer} />
				</div>
			) : null}

			{!breakdown.reconciles && <ReconciliationWarning />}
		</section>
	);
}

function WholePurchase({ breakdown, currency, source }: ItemizedReceiptProps) {
	const { lines } = breakdown;
	const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set());
	const [expanded, setExpanded] = useState(false);
	const allOpen = lines.every((line) => openIds.has(line.id));
	const appliedDiscount = lines.reduce((total, line) => total + line.discountMinor, 0);
	const hasDiscount = breakdown.discountMinor > 0 || appliedDiscount > 0;
	const charges = lines.filter((line) => line.isCharge);
	const hasCharges = charges.length > 0;
	const isLong = isLongList(lines);
	const canOpenAll = lines.length > 1 && breakdown.people.length > 1;

	function setOpen(lineId: string, open: boolean) {
		setOpenIds((current) => {
			if (current.has(lineId) === open) return current;
			const next = new Set(current);
			if (open) next.add(lineId);
			else next.delete(lineId);
			return next;
		});
	}

	return (
		<div className="@container/receipt">
			<div className="grid min-w-0 items-start gap-8 @min-[55rem]/receipt:grid-cols-[minmax(0,1fr)_400px] @min-[55rem]/receipt:gap-x-14">
				<div className="min-w-0">
					<div className="mb-1 flex min-w-0 flex-wrap items-center justify-between gap-x-3">
						<p className="text-ink-muted min-w-0 text-sm [overflow-wrap:anywhere]">
							{source ? `${source} · ` : ""}
							{countItems(lines.length, charges.length)}
						</p>
						{isLong ? (
							<JumpLink href="#total-compra" icon={ArrowDown}>
								Ir al total
							</JumpLink>
						) : null}
						{canOpenAll ? (
							<Button
								className="text-[.9375rem]"
								onClick={() => {
									if (!allOpen) setExpanded(true);
									setOpenIds(allOpen ? new Set() : new Set(lines.map((line) => line.id)));
								}}
								variant="text"
							>
								{/* Both labels share one cell, so switching them never reflows the row. */}
								<span className="grid text-sm font-semibold">
									<span aria-hidden className="invisible col-start-1 row-start-1">
										{allOpen ? "Abrir todos" : "Cerrar todos"}
									</span>
									<span className="col-start-1 row-start-1">
										{allOpen ? "Cerrar todos" : "Abrir todos"}
									</span>
								</span>
							</Button>
						) : null}
					</div>
					<ShortenedList expanded={expanded} lines={lines} setExpanded={setExpanded}>
						{(line) => (
							<LineDetails
								currency={currency}
								hasDiscount={hasDiscount}
								line={line}
								onToggle={(open) => setOpen(line.id, open)}
								open={openIds.has(line.id)}
							/>
						)}
					</ShortenedList>
				</div>
				<Panel
					role="region"
					aria-label="Total de la compra"
					className={cn("grid gap-3", jumpTarget)}
					id="total-compra"
					tabIndex={-1}
				>
					<div className="min-w-0">
						<SectionHeading>Total</SectionHeading>
						<dl className="divide-line border-line [&>div:last-child]:border-ink mt-2 divide-y border-t [&_dd]:font-bold [&>div]:py-3 [&>div:last-child]:border-t-2">
							{hasDiscount || hasCharges ? (
								<AmountRow label="Productos">
									{formatMoney(breakdown.beforeMinor, currency)}
								</AmountRow>
							) : null}
							{hasCharges && (
								<AmountRow label={charges.length === 1 ? charges[0].label : "Cargos"}>
									{formatMoney(breakdown.chargesMinor, currency)}
								</AmountRow>
							)}
							{hasDiscount && (
								<AmountRow label="Descuento global">
									−{formatMoney(breakdown.discountMinor, currency)}
								</AmountRow>
							)}
							<AmountRow label="Total" strong>
								{formatMoney(breakdown.totalMinor, currency)}
							</AmountRow>
						</dl>
					</div>
					{appliedDiscount !== breakdown.discountMinor && (
						<p className="text-danger-strong text-sm">
							Los descuentos de los productos suman {formatMoney(appliedDiscount, currency)}. El
							descuento global registrado es {formatMoney(breakdown.discountMinor, currency)}.
						</p>
					)}
					<p className="text-ink-muted text-sm leading-5">
						{hasDiscount
							? `El descuento se reparte según el precio de cada producto después de las ofertas. Al redondear, dos productos del mismo precio pueden diferir en ${formatMoney(1, currency)}.`
							: "Sin descuento global. Los precios ya incluyen las ofertas."}
						{hasCharges ? " Los cargos no reciben el descuento global." : ""}
					</p>
					{breakdown.people.length > 1 && (
						<ProductsByPerson breakdown={breakdown} currency={currency} />
					)}
				</Panel>
			</div>
		</div>
	);
}

/** A long receipt can have thousands of assignments. Only render them on demand. */
function ProductsByPerson({
	breakdown,
	currency,
}: {
	breakdown: ReceiptBreakdown;
	currency: string;
}) {
	const [open, setOpen] = useState(false);
	return (
		<Disclosure summary="Por persona" onToggle={(event) => setOpen(event.currentTarget.open)}>
			<div className="grid gap-4">
				{breakdown.people.map((person) => (
					<section key={person.id}>
						<h3 className="flex flex-wrap justify-between gap-x-3 font-bold">
							{personLabel(person)} <span>{formatMoney(person.totalMinor, currency)}</span>
						</h3>
						<p className="text-ink-muted text-sm">
							{person.itemCount
								? countItems(person.itemCount, person.chargeCount)
								: "Sin productos"}
						</p>
						{open && (
							<dl className="mt-2 grid gap-1.5 text-sm">
								{breakdown.lines.map((line) => {
									const share = line.shares.find((s) => s.person.id === person.id);
									return share ? (
										<AmountRow key={line.id} label={line.label}>
											{formatMoney(share.amountMinor, currency)}
										</AmountRow>
									) : null;
								})}
							</dl>
						)}
					</section>
				))}
			</div>
		</Disclosure>
	);
}

function LineDetails({
	currency,
	hasDiscount,
	line,
	onToggle,
	open,
}: {
	currency: string;
	hasDiscount: boolean;
	line: ReceiptLine;
	onToggle: (open: boolean) => void;
	open: boolean;
}) {
	return (
		<ProductDisclosure
			currency={currency}
			line={line}
			note={describeSharing(line)}
			hasDiscount={hasDiscount}
			onToggle={onToggle}
			open={open}
			prices={
				<span className={rowAmount}>
					{hasDiscount && <span className="sr-only">Final </span>}
					{formatMoney(line.finalMinor, currency)}
				</span>
			}
		/>
	);
}

/** A product that opens in place. Without `open`, the browser keeps its state. */
function ProductDisclosure({
	hasDiscount,
	currency,
	line,
	note,
	onToggle,
	open,
	prices,
}: {
	hasDiscount: boolean;
	currency: string;
	line: ReceiptLine;
	note: string;
	onToggle?: (open: boolean) => void;
	open?: boolean;
	prices: ReactNode;
}) {
	const pressedRef = useRef(false);
	return (
		<details
			className="group scroll-my-3"
			onToggle={(event) => {
				const details = event.currentTarget;
				onToggle?.(details.open);
				// Reveal only what the person opened here. "Abrir todos" must leave the page still.
				if (details.open && pressedRef.current) details.scrollIntoView({ block: "nearest" });
				pressedRef.current = false;
			}}
			open={open}
		>
			<summary
				className={cn(
					rowGrid,
					"hover:bg-blush focus-visible:outline-accent -mx-[8px] min-h-[60px] cursor-pointer scroll-my-3 list-none items-center rounded-xl px-[8px] py-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden",
				)}
				onClick={() => {
					pressedRef.current = true;
				}}
			>
				<ProductName whole={onToggle !== undefined} currency={currency} line={line} note={note} />
				{prices}
			</summary>
			<div className="grid min-w-0 gap-2 pt-1 pb-4 text-sm">
				{(hasDiscount || line.offer) && (
					<dl className="border-line mb-3 grid gap-2 border-b pb-3">
						{line.offer && (
							<>
								<AmountRow label="Precio">
									{formatMoney(line.offer.originalMinor, currency)}
								</AmountRow>
								<AmountRow label="Oferta del producto">
									−{formatMoney(line.offer.discountMinor, currency)}
								</AmountRow>
							</>
						)}
						{hasDiscount && (
							<>
								<AmountRow label="Antes">{formatMoney(line.beforeMinor, currency)}</AmountRow>
								<AmountRow label="Descuento global">
									{line.discountMinor ? "−" : ""}
									{formatMoney(line.discountMinor, currency)}
								</AmountRow>
							</>
						)}
						<AmountRow label="Final">{formatMoney(line.finalMinor, currency)}</AmountRow>
					</dl>
				)}
				<PersonAmounts currency={currency} line={line} />
				{line.product ? <ProductFacts currency={currency} line={line} /> : null}
			</div>
		</details>
	);
}

function ProductName({
	whole = false,
	currency,
	line,
	note,
}: {
	currency: string;
	line: ReceiptLine;
	note: string;
	whole?: boolean;
}) {
	const product = line.product;
	const quantity =
		product?.quantityUnit === "un" && product.quantityMilli
			? `${(product.quantityMilli / 1000).toLocaleString("es-CL")} ${product.quantityMilli === 1000 ? "unidad" : "unidades"}`
			: product && formatQuantity(product);
	const detail = [
		line.isCharge ? "Cargo" : null,
		quantity,
		product?.unitPriceMinor != null
			? `${formatMoney(product.unitPriceMinor, currency)} por ${unitLabel(referenceUnit(product.quantityUnit ?? "un"))}`
			: null,
		line.offer ? `Con ${formatMoney(line.offer.discountMinor, currency)} de descuento` : null,
	]
		.filter(Boolean)
		.join(" · ");
	const avatars =
		whole && !line.hasMissingShares && line.shares.length > 0 && line.shares.length <= 5;
	return (
		<>
			<span className="min-w-0 flex-[1_1_9rem] [overflow-wrap:anywhere]">
				<span className="block font-bold">{line.label}</span>
				{detail && <span className="text-ink-muted mt-0.5 block text-sm">{detail}</span>}
				<span
					className={cn(
						"text-ink-muted mt-0.5 block text-sm",
						avatars && "@min-[19rem]/line:sr-only",
						line.hasMissingShares && "text-danger-strong font-bold",
					)}
				>
					{note}
				</span>
			</span>
			{avatars && (
				<span aria-hidden className="hidden shrink-0 pl-[8px] @min-[19rem]/line:flex">
					{line.shares.map(({ person }) => (
						<Avatar
							key={person.id}
							participantId={person.id}
							name={person.name}
							size={32}
							className="border-paper -ml-[8px] border-2"
						/>
					))}
				</span>
			)}
		</>
	);
}

/** What each person pays of a product, with full names. */
function PersonAmounts({ currency, line }: { currency: string; line: ReceiptLine }) {
	const rounding = describeRounding(line, currency);
	return (
		<>
			<dl className="grid gap-2">
				{line.shares.map(({ amountMinor, person }) => (
					<AmountRow key={person.id} label={personLabel(person)}>
						{formatMoney(amountMinor, currency)}
					</AmountRow>
				))}
			</dl>
			{line.hasMissingShares ? (
				<p className="text-ink-muted mt-2 text-sm leading-5">
					Faltan asignaciones. Consulta División y reembolsos para confirmar los montos.
				</p>
			) : null}
			{rounding ? <p className="text-ink-muted mt-2 text-sm leading-5">{rounding}</p> : null}
		</>
	);
}

/** What the receipt printed goes apart from what is worked out here, so neither passes for the other. */
function ProductFacts({ currency, line }: { currency: string; line: ReceiptLine }) {
	const product = line.product!;
	const derived = formatDerivedPrices(derivePrices(product, line.beforeMinor));
	const facts: Array<[label: string, value: string | null | undefined]> = [
		["Cantidad", formatQuantity(product)],
		["Contenido", formatPackage(product)],
		[
			`Precio impreso por ${unitLabel(referenceUnit(product.quantityUnit ?? "un"))}`,
			product.unitPriceMinor === undefined ? null : formatMoney(product.unitPriceMinor, currency),
		],
		["Sale a", derived],
		["Nombre común", product.name],
		["Marca", product.brand],
		["Código de barras", product.gtin],
		["Código de la tienda", product.merchantCode],
	];
	return (
		<div className="border-line mt-3 border-t pt-3">
			<h3 className="text-sm font-semibold">Detalles del producto</h3>
			<dl className="mt-2 grid gap-2">
				{facts.map(([label, value]) =>
					value ? (
						<div className="flex flex-wrap items-baseline justify-between gap-x-4" key={label}>
							<dt className="text-ink-muted min-w-0 [overflow-wrap:anywhere]">{label}</dt>
							<dd className="min-w-0 text-right [overflow-wrap:anywhere]">{value}</dd>
						</div>
					) : null,
				)}
			</dl>
			{derived ? (
				<p className="text-ink-muted mt-2 text-sm leading-5">
					«Sale a» lo calculamos con el precio de la línea, con su oferta y sin el descuento global.
				</p>
			) : null}
		</div>
	);
}

function OwnShare({
	breakdown,
	currency,
	viewer,
}: {
	breakdown: ReceiptBreakdown;
	currency: string;
	viewer: ReceiptPerson;
}) {
	const lines = breakdown.lines.filter((line) =>
		line.shares.some((share) => share.person.isViewer),
	);
	const [expanded, setExpanded] = useState(false);
	const otherCount = breakdown.lines.length - lines.length;
	return (
		<>
			{breakdown.discountMinor > 0 ? (
				<p className="text-ink-muted mt-4 max-w-[70ch] text-sm leading-5">
					Tus montos ya consideran las ofertas de cada producto y el descuento global de la compra.
				</p>
			) : null}
			<div className="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-x-4">
				<p className="text-ink-muted min-w-0 flex-1 basis-32 text-sm">
					{countCharges(breakdown) > 0
						? `Tu parte incluye ${countItems(lines.length, viewer.chargeCount)}.`
						: otherCount === 0
							? "Participas en todos los productos."
							: `Participas en ${lines.length} de ${breakdown.lines.length} productos.`}
				</p>
				{isLongList(lines) ? (
					<JumpLink href="#total-tu-parte" icon={ArrowDown}>
						Ir al total
					</JumpLink>
				) : null}
			</div>
			<ShortenedList expanded={expanded} lines={lines} setExpanded={setExpanded}>
				{(line) => {
					const own = (
						<span className={rowAmount}>
							{formatMoney(
								line.shares.find((share) => share.person.isViewer)?.amountMinor ?? 0,
								currency,
							)}
						</span>
					);
					// Nothing to open when the product is only yours and has no details. Its name still lines up.
					const onlyYours = line.shares.length === 1 && !line.hasMissingShares;
					return onlyYours && !line.product && !line.offer && !breakdown.discountMinor ? (
						<div className={cn(rowGrid, "min-h-14 items-start py-3 text-sm")}>
							<ProductName currency={currency} line={line} note="Solo tú" />
							{own}
						</div>
					) : (
						<ProductDisclosure
							currency={currency}
							line={line}
							note={
								line.hasMissingShares
									? "División incompleta"
									: onlyYours
										? "Solo tú"
										: `${formatMoney(line.finalMinor, currency)} entre ${line.shares.length} personas`
							}
							prices={own}
							hasDiscount={breakdown.discountMinor > 0 || line.discountMinor > 0}
						/>
					);
				}}
			</ShortenedList>
			<dl
				className={cn("border-line-strong mt-4 border-t pt-5 text-sm", jumpTarget)}
				id="total-tu-parte"
				tabIndex={-1}
			>
				<AmountRow label="Tu parte" strong>
					{formatMoney(viewer.totalMinor, currency)}
				</AmountRow>
			</dl>
		</>
	);
}

function ShortenedList({
	children,
	expanded,
	lines,
	setExpanded,
}: {
	children: (line: ReceiptLine) => ReactNode;
	expanded: boolean;
	lines: ReceiptLine[];
	setExpanded: (expanded: boolean) => void;
}) {
	const listRef = useRef<HTMLUListElement>(null);
	const canShorten = isLongList(lines);
	const visible = canShorten && !expanded ? lines.slice(0, SHORT_LIST_LENGTH) : lines;

	function toggle(button: HTMLElement) {
		const previousTop = button.getBoundingClientRect().top;
		flushSync(() => setExpanded(!expanded));

		let target = button;
		if (expanded) {
			// The button moved up with the end of the list, so follow it.
			window.scrollBy({
				behavior: "instant",
				top: button.getBoundingClientRect().top - previousTop,
			});
		} else {
			// The first revealed product takes the place of the button. Continue reading there.
			const item = listRef.current?.children[SHORT_LIST_LENGTH] as HTMLElement;
			target = item.querySelector("summary") ?? item;
		}
		target.focus({ preventScroll: true });
		// Scrolling here also cancels the browser's scroll anchoring. It would otherwise hold
		// whatever follows the list in place and push the new products thousands of pixels away.
		target.scrollIntoView({ behavior: "instant", block: "nearest" });
	}

	return (
		<>
			<ul className="divide-line border-line divide-y border-y" ref={listRef}>
				{visible.map((line, index) => (
					<li
						className="focus-visible:outline-accent @container/line scroll-my-3 focus-visible:outline-2 focus-visible:outline-offset-2"
						key={line.id}
						tabIndex={expanded && index === SHORT_LIST_LENGTH ? -1 : undefined}
					>
						{children(line)}
					</li>
				))}
			</ul>
			{canShorten ? (
				<div className="mt-3 flex flex-col items-center gap-1">
					<Button
						aria-expanded={expanded}
						className="w-full scroll-my-3"
						onClick={(event) => toggle(event.currentTarget)}
						variant="secondary"
					>
						{expanded
							? lines.some((line) => line.isCharge)
								? "Mostrar menos líneas"
								: "Mostrar menos productos"
							: `Ver ${lines.length - SHORT_LIST_LENGTH} ${lines.some((line) => line.isCharge) ? "líneas" : "productos"} más`}
					</Button>
					<JumpLink href="#detalle" icon={ArrowUp}>
						Volver al inicio del detalle
					</JumpLink>
				</div>
			) : null}
		</>
	);
}

/** Native fragment navigation also moves keyboard focus on repeated visits. */
function JumpLink({
	children,
	href,
	icon: Icon,
}: {
	children: string;
	href: string;
	icon: typeof ArrowDown;
}) {
	return (
		<a
			className="text-ink-muted hover:text-ink focus-visible:outline-accent inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
			href={href}
		>
			<Icon aria-hidden className="shrink-0" size={16} />
			{children}
		</a>
	);
}

function AmountRow({
	children,
	label,
	strong = false,
}: {
	children: ReactNode;
	label: string;
	strong?: boolean;
}) {
	return (
		<div
			className={cn(
				"flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 [overflow-wrap:anywhere]",
				strong && "text-[1.1875rem] font-bold",
			)}
		>
			<dt>{label}</dt>
			<dd className="ml-auto text-right tabular-nums">{children}</dd>
		</div>
	);
}

function ReconciliationWarning() {
	return (
		<p
			role="alert"
			className="text-danger-strong mt-5 flex items-start gap-2 text-sm font-semibold"
		>
			<CircleAlert aria-hidden className="mt-0.5 shrink-0" size={16} />
			<span className="min-w-0 [overflow-wrap:anywhere]">
				Este detalle no coincide con los montos registrados del gasto. Para los pagos vale lo que
				dice{" "}
				<a className="inline-flex min-h-11 items-center underline" href="#division">
					División y reembolsos
				</a>
				.
			</span>
		</p>
	);
}
