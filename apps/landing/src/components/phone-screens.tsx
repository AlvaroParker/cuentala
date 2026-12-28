import { ArrowRight, ReceiptText, WalletCards } from "lucide-react";
import { type ComponentProps, useState } from "react";
import { AgreementStep, PeoplePair } from "@cuentala/ui/agreement-flow";
import { Avatar } from "@cuentala/ui/avatar";
import { BudgetBar } from "@cuentala/ui/budget-bar";
import { Button } from "@cuentala/ui/button";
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
		<h3 className={cn("font-display text-[2.0625rem] leading-[1.08]", className)} {...props} />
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

export function ExpensesScreen({ paid }: { paid: ReadonlySet<string> }) {
	const expenses = [...openBills.filter(({ id }) => paid.has(id)), ...paidBills, groceries];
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
						description={paid.has(expense.id) ? "Recién registrado" : paidBy(expense)}
						leading={<IconDisc icon={expense.icon} size={42} />}
						title={expense.name}
					/>
				))}
			</RowList>
		</>
	);
}

export function HouseScreen({ paid, go }: { paid: ReadonlySet<string>; go: Go }) {
	const pending = total(openBills.filter(({ id }) => !paid.has(id)));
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
	const due = unpaid(bills);
	const justPaid = openBills.filter(({ id }) => bills[id] === "paid");
	return (
		<>
			<Title>Cuentas de diciembre</Title>
			<p aria-live="polite" className="mt-2 text-[.9375rem]">
				<strong className="text-lg">{formatMoney(total(due))}</strong> por pagar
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
										{bills[id] === "received" ? "Boleta recibida" : "Estimado"}
									</span>
								</div>
							</div>
							{bills[id] === "received" ? (
								<Button className="mt-3.5 w-full" size="sm" onClick={() => onChange(id, "paid")}>
									Registrar pago
								</Button>
							) : (
								<Button
									className="mt-3.5 w-full"
									size="sm"
									variant="secondary"
									onClick={() => onChange(id, "received")}
								>
									Agregar boleta
								</Button>
							)}
						</Panel>
					</li>
				))}
			</ul>
			<Heading className="mt-8">Pagadas</Heading>
			<RowList className="mt-2">
				{[...justPaid, ...paidBills].map((bill) => (
					<ListRow
						key={bill.id}
						amount={formatMoney(bill.amountMinor)}
						className={row}
						description={bills[bill.id] === "paid" ? "Recién registrada" : paidBy(bill)}
						leading={<IconDisc icon={bill.icon} size={42} tone="mint" />}
						title={bill.name}
					/>
				))}
			</RowList>
		</>
	);
}

export function BudgetScreen({ paid, go }: { paid: ReadonlySet<string>; go: Go }) {
	const [scope, setScope] = useState<"household" | "personal">("household");
	const lines = budget(paid, scope);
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
					{personal ? "Llevas" : "Llevan"} {formatMoney(spent)} gastados
					{pending > 0 && ` y hay ${formatMoney(pending)} en cuentas por pagar`}. Contra un límite
					de {formatMoney(limit)}, son{" "}
					<strong>{formatMoney(limit - spent - pending)} de margen</strong>.
				</p>
				<Button arrow className="justify-self-start" variant="text" onClick={() => go("cuentas")}>
					Revisar cuentas por pagar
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
									{formatMoney(line.pendingMinor)} en cuentas por pagar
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

export function AgreementScreen({
	proposed,
	onPropose,
}: {
	proposed: boolean;
	onPropose: (proposed: boolean) => void;
}) {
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
				<AgreementStep current={!proposed} done={proposed} step={1} title="Propones el acuerdo">
					Nada cambia todavía.
				</AgreementStep>
				<AgreementStep current={proposed} step={2} title="Nico y Vale aceptan">
					Si alguien no acepta, todo queda igual.
				</AgreementStep>
				<AgreementStep step={3} title="Cada uno transfiere">
					Los saldos cambian cuando se registran los pagos.
				</AgreementStep>
			</ol>
			<Button
				className="mt-6 w-full"
				variant={proposed ? "secondary" : "primary"}
				onClick={() => onPropose(!proposed)}
			>
				{proposed ? "Cancelar propuesta" : "Proponer acuerdo"}
			</Button>
		</>
	);
}
