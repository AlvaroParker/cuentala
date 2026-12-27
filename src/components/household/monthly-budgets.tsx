"use client";

import { Pencil, Plus, TriangleAlert } from "lucide-react";
import { Page, SectionHeading } from "@/components/layout/page";
import { Disclosure } from "@/components/ui/disclosure";
import { ListRow, RowList } from "@/components/ui/list-row";
import { MonthStepper } from "@/components/ui/month-stepper";
import { HeroAmount, Panel } from "@/components/ui/panel";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { BillIcon, shortDate } from "./bill-display";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import type { BudgetCategory, BudgetReport } from "@/lib/types/monthly-budgets";
import { formatMoney, formatMonth } from "@/lib/util/format";
import { calendarMonthBounds, calendarMonthIndex } from "@/lib/util/spending-insights";
import { BudgetEditor } from "./budget-editor";

function money(value: number | null) {
	return value === null ? "Por confirmar" : formatMoney(value);
}

function closingLabel(historical: boolean, incomplete: boolean) {
	return historical ? "Cierre registrado" : incomplete ? "Cierre parcial" : "Cierre estimado";
}

function Calculation({
	category: c,
	historical,
}: {
	category: BudgetCategory;
	historical: boolean;
}) {
	return (
		<div className="pb-3 text-sm">
			<dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] gap-x-3 gap-y-1 tabular-nums [&_dd]:text-right [&_dd]:font-semibold">
				<dt>Gastado</dt>
				<dd>{money(c.actualMinor)}</dd>
				<dt>+ Cuentas por sumar</dt>
				<dd>{money(c.additionalMinor)}</dd>
				<dt>= {closingLabel(historical, c.incomplete)}</dt>
				<dd>{money(c.projectedMinor)}</dd>
				<dt>Límite</dt>
				<dd>{c.limitMinor === null ? "Sin límite" : money(c.limitMinor)}</dd>
			</dl>
			<p className="text-ink-muted mt-2">
				Previsto originalmente en cuentas: {money(c.expectedMinor)}
			</p>
		</div>
	);
}

function BudgetBar({ category: c }: { category: BudgetCategory }) {
	// Without a limit there is nothing to fill, and a full bar would look like a reached one.
	if (c.limitMinor === null)
		return (
			<div
				aria-hidden
				className="border-control group-hover/bar:border-ink mt-[13px] mb-1 border-t border-dashed"
			/>
		);
	const over = c.actualMinor > c.limitMinor;
	const total = Math.max(c.projectedMinor, c.limitMinor, 1);
	return (
		<div
			aria-hidden
			className="bg-paper-strong group-hover/bar:outline-control mt-[9px] flex h-[9px] overflow-hidden rounded-full group-hover/bar:outline-1 group-hover/bar:outline-offset-2"
		>
			<span
				className={over ? "bg-danger" : "bg-ink"}
				style={{ width: (c.actualMinor / total) * 100 + "%" }}
			/>
			<span className="bg-person-1" style={{ width: (c.additionalMinor / total) * 100 + "%" }} />
		</div>
	);
}

/** What is left today, and whether the bills still to come would go over the limit. */
function LimitStatus({ category }: { category: BudgetCategory }) {
	const { additionalMinor, incomplete, limitMinor, projectedMinor, remainingMinor } = category;
	if (limitMinor === null || remainingMinor === null)
		return <span className="text-ink-muted text-sm">Sin límite</span>;
	const overage = projectedMinor - limitMinor;
	// Bills left out of a partial projection can only add to it.
	const amount = (incomplete ? "al menos " : "") + money(overage);
	if (remainingMinor < 0)
		return (
			<>
				<p className="text-danger text-sm font-semibold">Exceso de {money(-remainingMinor)}</p>
				{additionalMinor > 0 && (
					<p className="text-pending-strong text-sm">
						Con las cuentas por sumar, el exceso llegaría a {amount}
					</p>
				)}
			</>
		);
	if (overage > 0)
		return (
			<>
				<p className="text-pending-strong flex items-start gap-1.5 font-semibold">
					<TriangleAlert aria-hidden className="mt-1 shrink-0" size={16} />
					<span className="min-w-0">Exceso proyectado de {amount}</span>
				</p>
				<p className="text-ink-muted text-sm">
					Disponible {money(remainingMinor)} antes de sumar las cuentas
				</p>
			</>
		);
	if (!incomplete && remainingMinor === 0)
		return <span className="text-sm">Justo en el límite</span>;
	return incomplete || additionalMinor > 0 ? (
		<p className="text-sm font-semibold">
			Disponible {money(remainingMinor)} antes de sumar las cuentas
		</p>
	) : (
		<p className="text-ink-muted text-sm">Quedan {money(remainingMinor)}</p>
	);
}

function Commitments({ report, icons }: { report: BudgetReport; icons: Record<string, string> }) {
	const { commitments, month, scope, today } = report;
	const included = commitments.filter((c) => c.projection === "included");
	const rest = commitments.filter((c) => c.projection !== "included");
	const action = { href: "/household/bills?month=" + month, label: "Revisar cuentas" };
	function rows(items: typeof commitments) {
		return (
			<RowList className="mt-2">
				{items.map((c, i) => {
					const overdue = !c.paidOn && c.dueDate && c.dueDate < today;
					const status = c.expenseDate
						? (c.expenseChanged ? "Gasto modificado" : "Gasto vinculado") +
							" · " +
							shortDate(c.expenseDate, today)
						: c.possibleMatches
							? "Posible coincidencia. Revisa el vínculo antes de sumarla."
							: c.projection === "unknown"
								? "Faltan datos. Sin sumar al cierre."
								: c.projection === "included"
									? "Incluida en la proyección"
									: "Sin gasto vinculado";

					return (
						<ListRow
							key={i}
							leading={
								<BillIcon
									iconKey={c.kindId ? icons[c.kindId] : undefined}
									tone={c.paidOn ? "mint" : "peach"}
								/>
							}
							title={c.label}
							description={
								<>
									<span className={overdue ? "text-danger" : undefined}>
										{c.paidOn
											? "Proveedor pagado el " + shortDate(c.paidOn, today)
											: c.dueDate
												? (overdue ? "Venció el " : "Vence el ") + shortDate(c.dueDate, today)
												: "Sin vencimiento"}
									</span>
									{c.deleted && <span className="block">Gasto eliminado.</span>}
									{c.projection !== "included" && <span className="block">{status}</span>}
									{!c.kindId && <span className="block">Sin categoría</span>}
									{scope === "personal" && !c.expenseDate && (
										<span className="block">
											Tu parte estimada · {money(c.estimatedShareMinor)}
										</span>
									)}
								</>
							}
							amount={money(c.invoiceMinor ?? c.expectedMinor)}
							status={
								<span className="text-pending">
									{c.invoiceMinor === null ? "Estimado" : "Boleta"}
								</span>
							}
						/>
					);
				})}
			</RowList>
		);
	}
	return (
		<section className="mt-9">
			<SectionHeading action={action}>
				{included.length ? "Cuentas por sumar" : "Cuentas previstas"}
			</SectionHeading>
			{!commitments.length && (
				<p className="text-ink-muted mt-2 text-sm">No hay cuentas previstas para este mes.</p>
			)}
			{!!included.length && rows(included)}
			{!!rest.length &&
				(included.length ? (
					<Disclosure className="mt-4" summary="Otras cuentas del mes">
						{rows(rest)}
					</Disclosure>
				) : (
					rows(rest)
				))}
		</section>
	);
}
export function MonthlyBudgets({
	report,
	canEdit,
	icons,
}: {
	report: BudgetReport;
	canEdit: boolean;
	icons: Record<string, string>;
}) {
	const router = useRouter();
	const [pending, startTransition] = useTransition();
	const [view, setView] = useState<BudgetCategory | "new" | "month" | null>(null);
	const [notice, setNotice] = useState("");
	const { month, scope, totals, historical, categories, commitments, otherCurrencyCount } = report;
	const monthName = formatMonth(month);
	const monthLabel = monthName.charAt(0).toUpperCase() + monthName.slice(1);
	const personal = scope === "personal";
	const active = categories.filter(
		(c) => c.limitMinor !== null || c.actualMinor || commitments.some((b) => b.kindId === c.kindId),
	);
	function navigate(period: string, nextScope = scope) {
		setView(null);
		startTransition(() =>
			router.push(`/household/budgets?month=${period}&scope=${nextScope}`, { scroll: false }),
		);
	}
	function step(offset: number) {
		navigate(calendarMonthBounds(calendarMonthIndex(month) + offset).dateFrom.slice(0, 7));
	}
	const add = canEdit && categories.some((c) => c.limitMinor === null) && (
		<Button
			variant="secondary"
			size="sm"
			className="mt-3.5"
			disabled={pending}
			onClick={() => setView("new")}
		>
			<Plus size={17} aria-hidden />
			{categories.some((c) => c.limitMinor !== null) ? "Fijar otro límite" : "Fijar un límite"}
		</Button>
	);
	return (
		<Page
			title="Presupuesto"
			back={{ label: "Volver", href: "/household" }}
			actions={
				<div className="flex min-w-0 flex-wrap gap-3 max-md:w-full">
					<MonthStepper
						label={monthLabel}
						previous={month === "1000-01" ? null : () => step(-1)}
						next={month === "9999-12" ? null : () => step(1)}
						onChoose={() => setView("month")}
						disabled={pending}
					/>
					<SegmentedControl
						className="w-full max-w-full md:w-auto md:min-w-[259px]"
						label="Vista del presupuesto"
						options={[
							{ label: "Toda la casa", value: "household", disabled: pending },
							{ label: "Mi parte", value: "personal", disabled: pending },
						]}
						value={scope}
						onChange={(s) => navigate(month, s)}
					/>
				</div>
			}
		>
			<div className="grid items-start gap-8 [overflow-wrap:anywhere] md:grid-cols-[minmax(0,305px)_minmax(0,1fr)] md:gap-9 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-14">
				<section aria-label="Resumen del mes">
					<Panel tone="blush" className="grid gap-2 text-[.9375rem]">
						<strong>
							{historical
								? "Cierre registrado de " + monthName
								: totals.incomplete
									? "Cierre parcial de " + monthName
									: monthLabel.split(" ")[0] + " cerraría en"}
						</strong>
						<HeroAmount className="md:text-[2.875rem]">{money(totals.projectedMinor)}</HeroAmount>
						<p>
							{personal ? "Llevas" : "Llevan"} {money(totals.actualMinor)} gastados
							{!historical && " y hay " + money(totals.additionalMinor) + " en cuentas por sumar"}.
						</p>
						{totals.incomplete && (
							<p className="text-pending-strong mt-3 text-sm">
								Quedan cuentas por revisar. Las posibles coincidencias y los montos sin confirmar no
								se suman.
							</p>
						)}
						{otherCurrencyCount > 0 && (
							<p className="text-pending-strong mt-3 text-sm">
								{otherCurrencyCount === 1
									? "Hay 1 gasto en otra moneda que no está incluido en estos montos."
									: `Hay ${otherCurrencyCount} gastos en otra moneda que no están incluidos en estos montos.`}
							</p>
						)}

						<Disclosure summary="Cómo se calcula" className="border-line-strong">
							<p className="text-sm">
								{historical
									? "En meses pasados solo contamos los gastos registrados por fecha del gasto. Los reembolsos no cambian el consumo."
									: "Sumamos las cuentas sin gasto vinculado, aunque ya se hayan pagado. Usamos la boleta o, si falta, el monto previsto. Los reembolsos no cambian el consumo."}
							</p>
							{totals.expectedMinor !== totals.additionalMinor && (
								<p className="mt-2 text-sm">
									Previsto originalmente en cuentas: {money(totals.expectedMinor)}
								</p>
							)}
						</Disclosure>
					</Panel>
				</section>
				<div className="min-w-0">
					<section aria-label="Presupuestos por categoría" aria-busy={pending}>
						<p className="text-ink-muted mb-1.5 text-[.9375rem]">
							{personal
								? "Solo tú ves estos límites. El consumo suma tus partes de los gastos."
								: canEdit
									? "Toda la casa ve estos límites."
									: "Solo quienes administran la casa pueden cambiar estos límites."}
						</p>
						<p role="status" className="text-positive-strong text-sm">
							{pending ? "Actualizando…" : notice}
						</p>
						{active.length ? (
							<>
								<RowList>
									{active.map((c) => (
										<li key={c.kindId} className="pt-3.5 pb-0">
											<div className="flex flex-wrap items-center gap-3">
												<BillIcon iconKey={icons[c.kindId]} />
												<div className="min-w-0 flex-[1_1_5rem] max-[360px]:basis-1/2">
													<h2 className="font-bold">{c.name}</h2>
													<LimitStatus category={c} />
												</div>
												<div className="ml-auto max-w-[40%] min-w-min text-right wrap-break-word tabular-nums max-[360px]:max-w-[70%]">
													<strong className="whitespace-nowrap">{money(c.actualMinor)}</strong>
													{c.limitMinor !== null && (
														<p className="text-ink-muted text-sm">de {money(c.limitMinor)}</p>
													)}
													{c.limitMinor === null && c.additionalMinor > 0 && (
														<p className="text-ink-muted text-sm">
															{money(c.additionalMinor)} por sumar
														</p>
													)}
												</div>
												{canEdit && (
													<Button
														disabled={pending}
														size="sm"
														className="size-11 shrink-0 p-0"
														variant="ghost"
														aria-label={
															(c.revision ? "Editar límite de " : "Fijar límite de ") + c.name
														}
														onClick={() => setView(c)}
													>
														<Pencil size={19} aria-hidden />
													</Button>
												)}
											</div>
											<details>
												<summary className="group/bar min-h-11 cursor-pointer list-none pt-px [&::-webkit-details-marker]:hidden">
													<span className="sr-only">Cálculo de {c.name}</span>
													<BudgetBar category={c} />
													{c.limitMinor !== null && c.additionalMinor > 0 && (
														<span className="text-ink-muted mt-2 flex items-center gap-2 text-sm">
															<span className="bg-person-1 size-2.5 shrink-0 rounded-[3px]" />
															{money(c.additionalMinor)} en cuentas por sumar
														</span>
													)}
													{c.incomplete && (
														<span className="text-pending block text-sm">Cierre parcial</span>
													)}
												</summary>
												<Calculation category={c} historical={historical} />
											</details>
										</li>
									))}
								</RowList>
								{add}
							</>
						) : (
							<EmptyState
								illustration="boleta"
								title="Sin presupuestos por categoría"
								description={
									canEdit
										? "Elige una categoría y define cuánto quieres gastar este mes."
										: "Cuando se registren gastos o límites, podrás consultarlos aquí."
								}
								action={add}
							/>
						)}
					</section>
					<Commitments report={report} icons={icons} />
				</div>
			</div>
			{view === "month" ? (
				<Dialog open title="Elegir mes" onClose={() => setView(null)}>
					<form
						className="grid gap-5"
						onSubmit={(event) => {
							event.preventDefault();
							navigate(String(new FormData(event.currentTarget).get("month")));
						}}
					>
						<Field
							label="Mes del presupuesto"
							id="month"
							type="month"
							name="month"
							defaultValue={month}
							min="1000-01"
							max="9999-12"
							required
						/>
						<Button type="submit">Ver presupuesto</Button>
					</form>
				</Dialog>
			) : (
				view &&
				canEdit && (
					<BudgetEditor
						report={report}
						initial={view}
						monthName={monthName}
						close={() => setView(null)}
						saved={(message) => {
							setView(null);
							setNotice(message);
							startTransition(() => router.refresh());
						}}
					/>
				)
			)}
		</Page>
	);
}
