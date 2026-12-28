"use client";

import { Flame } from "lucide-react";
import { type ReactNode, useState } from "react";
import { PeoplePair } from "@cuentala/ui/agreement-flow";
import { Avatar } from "@cuentala/ui/avatar";
import { BudgetBar } from "@cuentala/ui/budget-bar";
import { IconDisc } from "@cuentala/ui/list-row";
import { formatMoney } from "@cuentala/ui/money";
import { Panel } from "@cuentala/ui/panel";
import { agreement, budget, debts, openBills } from "@/lib/house";
import { names } from "@/lib/people";
import { Phone, type Screen } from "./phone";
import { SectionTitle } from "./section-title";

const services = budget(new Set(), "household").find(({ id }) => id === "servicios")!;
const gas = openBills[0];

const stops: readonly {
	screen: Screen;
	title: string;
	text: string;
	/** Small screens show this part of the app instead of the phone. */
	excerpt: ReactNode;
}[] = [
	{
		screen: "resumen",
		title: "Quién le debe a quién",
		text: "Cada gasto compartido actualiza los saldos. Ves a quién le debes, quién te debe y por qué.",
		excerpt: (
			<ul className="grid gap-3.5">
				<li className="flex items-center gap-3">
					<Avatar name="Nico" participantId="nico" size={42} />
					<span className="min-w-0 flex-1 leading-[1.3]">
						<strong className="block">Le debes a Nico</strong>
						<span className="text-ink-muted text-sm">Luz</span>
					</span>
					<strong>{formatMoney(debts.camiToNico)}</strong>
				</li>
				<li className="flex items-center gap-3">
					<Avatar name="Vale" participantId="vale" size={42} />
					<span className="min-w-0 flex-1 leading-[1.3]">
						<strong className="block">Vale te debe</strong>
						<span className="text-ink-muted text-sm">Internet</span>
					</span>
					<strong className="text-positive">{formatMoney(debts.valeToCami)}</strong>
				</li>
			</ul>
		),
	},
	{
		screen: "cuentas",
		title: "Que no se pase ninguna cuenta",
		text: "Gas, internet, gastos comunes. Cada boleta con su vencimiento y con quien queda a cargo de pagarla.",
		excerpt: (
			<div className="flex items-center gap-3">
				<IconDisc icon={Flame} size={42} tone="peach" />
				<span className="min-w-0 flex-1 leading-[1.3]">
					<strong className="block">{gas.name}</strong>
					<span className="text-ink-muted text-sm">
						Vence el {gas.day} dic · {gas.payer}
					</span>
				</span>
				<strong>{formatMoney(gas.amountMinor)}</strong>
			</div>
		),
	},
	{
		screen: "presupuesto",
		title: "Cómo va a cerrar el mes",
		text: "El presupuesto suma lo que ya gastaron y también las cuentas que faltan por pagar.",
		excerpt: (
			<div>
				<p className="flex flex-wrap justify-between gap-x-3">
					<strong>{services.name}</strong>
					<span>
						<strong>{formatMoney(services.spentMinor + services.pendingMinor)}</strong> de{" "}
						{formatMoney(services.limitMinor)}
					</span>
				</p>
				<BudgetBar {...services} />
				<p className="text-ink-muted mt-2 text-sm">
					Quedarían {formatMoney(services.limitMinor - services.spentMinor - services.pendingMinor)}
				</p>
			</div>
		),
	},
	{
		screen: "acuerdo",
		title: "Menos vueltas para pagar",
		text: "Si tú le debes a Nico y Vale te debe a ti, Vale puede pagarle directo. Se aplica solo si todos aceptan.",
		excerpt: (
			<div className="flex items-center gap-3">
				<PeoplePair compact from="vale" names={names} to="nico" />
				<span className="min-w-0 flex-1 text-[.9375rem] leading-[1.3]">Vale le paga a Nico</span>
				<strong>{formatMoney(agreement.valeToNico)}</strong>
			</div>
		),
	},
];

export function HouseTour() {
	const [screen, setScreen] = useState<Screen>("resumen");
	return (
		<section
			aria-labelledby="casa-titulo"
			className="bg-ink text-blush gutters py-[60px] md:py-[104px]"
			id="casa"
		>
			<div className="items-center justify-between gap-16 lg:flex">
				<div className="min-w-0 lg:max-w-[580px] lg:flex-1">
					<SectionTitle className="text-surface" id="casa-titulo">
						La casa completa, <span className="whitespace-nowrap">al día.</span>
					</SectionTitle>
					<p className="mt-[30px] hidden text-[1.1875rem] leading-normal lg:block">
						Elige una y pruébala en el teléfono. Los datos son de ejemplo.
					</p>
					<div className="-mx-5 mt-7 hidden gap-1.5 lg:grid">
						{stops.map((stop) => (
							<button
								aria-pressed={screen === stop.screen}
								className="hover:bg-accent-strong/60 aria-pressed:bg-accent-strong rounded-[18px] p-5 text-left"
								key={stop.screen}
								onClick={() => setScreen(stop.screen)}
								type="button"
							>
								<strong className="text-surface block text-[1.3125rem] leading-tight">
									{stop.title}
								</strong>
								<span className="mt-1.5 block text-[1.0625rem] leading-[1.45]">{stop.text}</span>
							</button>
						))}
					</div>
					<ul className="mt-8 grid gap-x-8 gap-y-9 md:grid-cols-2 lg:hidden">
						{stops.map((stop) => (
							<li key={stop.screen}>
								<Panel className="border-0 p-4 md:p-4">{stop.excerpt}</Panel>
								<h3 className="text-surface mt-4 text-xl leading-tight font-bold">{stop.title}</h3>
								<p className="mt-1.5 text-[1.0625rem] leading-[1.45]">{stop.text}</p>
							</li>
						))}
					</ul>
				</div>
				<Phone
					className="mx-auto hidden shrink-0 lg:flex"
					screen={screen}
					onScreenChange={setScreen}
				/>
			</div>
		</section>
	);
}
