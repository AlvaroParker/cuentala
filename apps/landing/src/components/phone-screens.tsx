import { ArrowRight, Check, ReceiptText, WalletCards } from "lucide-react";
import Image from "next/image";
import { type ComponentProps, useState } from "react";
import boleta from "@cuentala/brand/assets/boleta.webp";
import { AgreementStep, PeoplePair } from "@cuentala/ui/agreement-flow";
import { Avatar } from "@cuentala/ui/avatar";
import { BudgetBar } from "@cuentala/ui/budget-bar";
import { Button, buttonClassName } from "@cuentala/ui/button";
import { cn } from "@cuentala/ui/cn";
import { IconDisc, ListRow, RowList } from "@cuentala/ui/list-row";
import { formatMoney } from "@cuentala/ui/money";
import { HeroAmount, Panel } from "@cuentala/ui/panel";
import { SegmentedControl } from "@cuentala/ui/segmented-control";
import {
	agreement,
	type Bill,
	type BillState,
	budget,
	debts,
	groceries,
	openBills,
	paidBills,
} from "@/lib/house";
import { names } from "@/lib/people";
import type { Screen } from "./phone";

type Go = (screen: Screen) => void;
type Bills = Record<string, BillState>;

// The shared components grow at `md`, but the phone keeps its size on every window.
const panel = "md:px-5 md:py-[22px]";
const row = "md:px-1";

function Title({ className, ...props }: ComponentProps<"h3">) {
	return (
		<h3
			className={cn("font-display text-[2.0625rem] leading-[1.08] outline-none", className)}
			tabIndex={-1}
			{...props}
		/>
	);
}

function Heading({ className, ...props }: ComponentProps<"h4">) {
	return (
		<h4 className={cn("font-display text-[1.5625rem] leading-[1.08]", className)} {...props} />
	);
}

const unpaid = (bills: Bills) => openBills.filter(({ id }) => bills[id] !== "paid");
const total = (items: readonly Bill[]) => items.reduce((sum, item) => sum + item.amountMinor, 0);
const paidBy = ({ payer, day }: Bill) =>
	payer === "ti" ? `Pagaste tú el ${day} dic` : `Pagó ${payer} el ${day} dic`;

export function SummaryScreen({ bills, go }: { bills: Bills; go: Go }) {
	const due = unpaid(bills);
	return (
		<>
			<Title>Hola, Cami.</Title>
			<Panel tone="plum" className={cn(panel, "mt-[18px]")}>
				<div className="flex items-center gap-4">
					<Avatar name="Nico" participantId="nico" size={48} />
					<p className="leading-[1.3]">
						<strong className="text-surface block text-lg">Le debes a Nico</strong>
						Cuenta de luz
					</p>
				</div>
				<HeroAmount className="text-surface mt-4 text-[3.5rem] md:text-[3.5rem]">
					{formatMoney(debts.camiToNico)}
				</HeroAmount>
				<button
					className="border-blush/30 group/hint mt-5 flex w-full items-center gap-4 border-t pt-4 text-left text-[.9375rem] leading-[1.4]"
					onClick={() => go("acuerdo")}
					type="button"
				>
					<span className="flex-1 group-hover/hint:underline">
						Podrías pagar{" "}
						<strong className="text-surface">{formatMoney(agreement.camiToNico)}</strong> en vez de{" "}
						{formatMoney(debts.camiToNico)} si Vale le transfiere directo a Nico.
					</span>
					<ArrowRight aria-hidden size={19} />
				</button>
			</Panel>
			<Heading className="mt-8">Te deben</Heading>
			<ul className="mt-2">
				<ListRow
					amount={<span className="text-positive text-xl">{formatMoney(debts.valeToCami)}</span>}
					className={row}
					description="Internet"
					leading={<Avatar name="Vale" participantId="vale" size={46} />}
					title="Vale"
				/>
			</ul>
			<div className="mt-7 flex items-center justify-between">
				<Heading>Por vencer</Heading>
				<Button arrow variant="text" onClick={() => go("cuentas")}>
					Ver cuentas
				</Button>
			</div>
			{due.length ? (
				<RowList className="mt-1">
					{due.map(({ id, name, icon, day, amountMinor }) => (
						<ListRow
							key={id}
							amount={formatMoney(amountMinor)}
							className={row}
							description={`Vence el ${day} dic`}
							leading={<IconDisc icon={icon} size={42} tone="peach" />}
							title={name}
						/>
					))}
				</RowList>
			) : (
				<p className="text-ink-muted mt-2">No quedan cuentas por pagar este mes.</p>
			)}
		</>
	);
}

export function ExpensesScreen() {
	const expenses = [...paidBills, groceries];
	return (
		<>
			<Title>Gastos</Title>
			<p className="mt-2 text-[.9375rem]">
				<strong className="text-lg">{formatMoney(total(expenses))}</strong> entre tres en diciembre
			</p>
			<RowList className="mt-5">
				{expenses.map((expense) => (
					<ListRow
						key={expense.id}
						amount={formatMoney(expense.amountMinor)}
						className={row}
						description={paidBy(expense)}
						leading={<IconDisc icon={expense.icon} size={42} />}
						title={expense.name}
					/>
				))}
			</RowList>
		</>
	);
}

export function AddScreen() {
	return (
		<>
			<Title>Agregar gasto</Title>
			<p className="text-ink-muted mt-2 text-[.9375rem] leading-normal">
				Anota quién pagó y elige cómo dividirlo: en partes iguales, por producto o con montos
				distintos.
			</p>
			<Image alt="" className="mx-auto mt-8 rounded-full" height={180} src={boleta} width={180} />
			<p className="mt-6 text-center leading-normal">
				Pruébalo con la boleta del supermercado, más arriba en esta página.
			</p>
			<a className={buttonClassName({ className: "mt-4 w-full" })} href="#ejemplo">
				Repartir la boleta
			</a>
		</>
	);
}

export function HouseScreen({ bills, go }: { bills: Bills; go: Go }) {
	const pending = total(unpaid(bills));
	return (
		<>
			<Title>Casa Ñuñoa</Title>
			<ul className="mt-4 flex gap-2.5">
				{["cami", "nico", "vale"].map((id) => (
					<li className="flex items-center gap-1.5 text-[.9375rem] font-semibold" key={id}>
						<Avatar name={names.get(id) ?? ""} participantId={id} size={32} />
						{names.get(id)}
					</li>
				))}
			</ul>
			<RowList className="mt-6">
				<ListRow
					chevron
					className={row}
					description={pending ? `${formatMoney(pending)} por pagar` : "Todo pagado"}
					leading={<IconDisc icon={ReceiptText} size={42} tone="peach" />}
					title="Cuentas"
					onClick={() => go("cuentas")}
				/>
				<ListRow
					chevron
					className={row}
					description="Límites de la casa y tu parte"
					leading={<IconDisc icon={WalletCards} size={42} tone="blush" />}
					title="Presupuesto"
					onClick={() => go("presupuesto")}
				/>
			</RowList>
		</>
	);
}

export function BillsScreen({
	bills,
	onChange,
}: {
	bills: Bills;
	onChange: (id: string, state: BillState) => void;
}) {
	// A bill paid here keeps its place until the visitor leaves, so nothing slides under the pointer.
	const [due] = useState(() => unpaid(bills));
	const settled = openBills.filter((bill) => !due.includes(bill));
	return (
		<>
			<Title>Cuentas de diciembre</Title>
			<p aria-live="polite" className="mt-2 text-[.9375rem]">
				<strong className="text-lg">{formatMoney(total(unpaid(bills)))}</strong> por pagar
			</p>
			<Heading className="mt-6">Por pagar</Heading>
			{due.length === 0 && (
				<p className="text-ink-muted mt-2">No quedan cuentas por pagar este mes.</p>
			)}
			<ul className="mt-3 grid gap-3">
				{due.map(({ id, name, icon, day, payer, amountMinor }) => (
					<li key={id}>
						<Panel className="px-[18px] py-[18px] md:px-[18px] md:py-[18px]">
							<div className="flex items-start gap-3">
								<IconDisc icon={icon} size={44} tone="peach" />
								<div className="min-w-0 flex-1 leading-[1.35]">
									<strong className="block">{name}</strong>
									<span className="text-ink-muted block text-sm">Vence el {day} dic</span>
									<span className="text-ink-muted block text-sm">
										{payer === "ti" ? "Te toca pagarla" : `Le toca pagar a ${payer}`}
									</span>
								</div>
								<div className="text-right leading-[1.35]">
									<strong className="block text-lg">{formatMoney(amountMinor)}</strong>
									<span className="text-pending text-sm font-semibold">
										{bills[id] === "estimated" ? "Estimado" : "Boleta recibida"}
									</span>
								</div>
							</div>
							{/* One button for every state keeps keyboard focus in place. */}
							<Button
								aria-disabled={bills[id] === "paid" || undefined}
								className="aria-disabled:bg-mint aria-disabled:text-ink mt-3.5 w-full aria-disabled:cursor-default"
								size="sm"
								variant={bills[id] === "estimated" ? "secondary" : "primary"}
								onClick={(event) => {
									// A double click must not go through two steps.
									if (event.detail > 1 || bills[id] === "paid") return;
									onChange(id, bills[id] === "estimated" ? "received" : "paid");
								}}
							>
								{bills[id] === "paid" && <Check aria-hidden size={18} />}
								{
									{ estimated: "Agregar boleta", received: "Marcar pagada", paid: "Pagada" }[
										bills[id]
									]
								}
							</Button>
						</Panel>
					</li>
				))}
			</ul>
			<Heading className="mt-8">Pagadas</Heading>
			<RowList className="mt-2">
				{[...settled, ...paidBills].map((bill) => (
					<ListRow
						key={bill.id}
						amount={formatMoney(bill.amountMinor)}
						className={row}
						description={bills[bill.id] === "paid" ? "Pagada recién" : paidBy(bill)}
						leading={<IconDisc icon={bill.icon} size={42} tone="mint" />}
						title={bill.name}
					/>
				))}
			</RowList>
		</>
	);
}

export function BudgetScreen({ go }: { go: Go }) {
	const [scope, setScope] = useState<"household" | "personal">("household");
	const lines = budget(scope);
	const spent = lines.reduce((sum, line) => sum + line.spentMinor, 0);
	const pending = lines.reduce((sum, line) => sum + line.pendingMinor, 0);
	const limit = lines.reduce((sum, line) => sum + line.limitMinor, 0);
	const personal = scope === "personal";
	return (
		<>
			<Title>Presupuesto</Title>
			<SegmentedControl
				className="mt-3"
				label="Vista del presupuesto"
				options={[
					{ label: "Toda la casa", value: "household" },
					{ label: "Mi parte", value: "personal" },
				]}
				value={scope}
				onChange={setScope}
			/>
			<Panel tone="blush" className={cn(panel, "mt-[18px] grid gap-2.5 text-[.9375rem]")}>
				<strong>Diciembre cerraría en</strong>
				<HeroAmount className="md:text-[2.75rem]">{formatMoney(spent + pending)}</HeroAmount>
				<p className="leading-normal">
					{personal ? "Llevas" : "Llevan"} {formatMoney(spent)} gastados y hay{" "}
					{formatMoney(pending)} en cuentas por sumar. Contra un límite de {formatMoney(limit)}, son{" "}
					<strong>{formatMoney(limit - spent - pending)} de margen</strong>.
				</p>
				<Button arrow className="justify-self-start" variant="text" onClick={() => go("cuentas")}>
					Revisar cuentas
				</Button>
			</Panel>
			<p className="text-ink-muted mt-7 text-[.9375rem]">
				{personal ? "Solo tú ves estos límites." : "Toda la casa ve estos límites."}
			</p>
			<RowList className="mt-3">
				{lines.map((line) => {
					const left = line.limitMinor - line.spentMinor - line.pendingMinor;
					return (
						<li className="py-4" key={line.id}>
							<div className="flex items-center gap-3">
								<IconDisc icon={line.icon} size={42} />
								<div className="min-w-0 flex-1 leading-[1.4]">
									<strong className="block">{line.name}</strong>
									<span className="text-sm">
										{left === 0
											? "Justo en el límite"
											: `${line.pendingMinor ? "Quedarían" : "Quedan"} ${formatMoney(left)}`}
									</span>
								</div>
								<div className="text-right leading-[1.4]">
									<strong className="block">{formatMoney(line.spentMinor)}</strong>
									<span className="text-ink-muted text-sm">de {formatMoney(line.limitMinor)}</span>
								</div>
							</div>
							<BudgetBar
								limitMinor={line.limitMinor}
								pendingMinor={line.pendingMinor}
								spentMinor={line.spentMinor}
							/>
							{line.pendingMinor > 0 && (
								<p className="text-ink-muted mt-2 flex items-center gap-2 text-sm">
									<span aria-hidden className="bg-person-1 size-2.5 rounded-[3px]" />
									{formatMoney(line.pendingMinor)} en cuentas por sumar
								</p>
							)}
						</li>
					);
				})}
			</RowList>
		</>
	);
}

function PaymentRow({
	from,
	to,
	children,
	amountMinor,
}: {
	from: string;
	to: string;
	children: string;
	amountMinor: number;
}) {
	return (
		<li className="flex items-center gap-3 py-3.5">
			<PeoplePair compact from={from} names={names} to={to} />
			<span className="min-w-0 flex-1 text-[.9375rem] leading-[1.3]">{children}</span>
			<strong>{formatMoney(amountMinor)}</strong>
		</li>
	);
}

export function AgreementScreen() {
	return (
		<>
			<Title>Simplificar deudas</Title>
			<p className="text-ink-muted mt-2 text-[.9375rem] leading-normal">
				Vale te debe a ti y tú le debes a Nico. Si Vale le transfiere directo, tú solo pagas la
				diferencia.
			</p>
			<Heading className="mt-6">Hoy</Heading>
			<RowList className="mt-2.5 border-b-0">
				<PaymentRow amountMinor={debts.camiToNico} from="cami" to="nico">
					Tú le pagas a Nico
				</PaymentRow>
				<PaymentRow amountMinor={debts.valeToCami} from="vale" to="cami">
					Vale te paga a ti
				</PaymentRow>
			</RowList>
			<Panel
				tone="blush"
				className="mt-5 px-[18px] pt-[18px] pb-1.5 md:px-[18px] md:pt-[18px] md:pb-1.5"
			>
				<Heading>Con acuerdo</Heading>
				<RowList className="border-line-strong divide-line-strong mt-2.5 border-b-0">
					<PaymentRow amountMinor={agreement.valeToNico} from="vale" to="nico">
						Vale le paga a Nico
					</PaymentRow>
					<PaymentRow amountMinor={agreement.camiToNico} from="cami" to="nico">
						Tú pagas la diferencia
					</PaymentRow>
				</RowList>
			</Panel>
			<Heading className="mt-8">Cómo sigue</Heading>
			<ol className="mt-4 grid gap-5">
				<AgreementStep current step={1} title="Vale propone el acuerdo">
					La simulación no cambia los saldos.
				</AgreementStep>
				<AgreementStep step={2} title="Todos los involucrados aceptan">
					Nadie debe transferir antes de que acepten todos.
				</AgreementStep>
				<AgreementStep step={3} title="Vale transfiere y lo confirma">
					Recién ahí bajan las deudas.
				</AgreementStep>
			</ol>
		</>
	);
}
