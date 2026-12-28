import {
	Armchair,
	Building2,
	Droplets,
	Flame,
	House,
	Lightbulb,
	type LucideIcon,
	ShoppingBasket,
	Wifi,
} from "lucide-react";

export type BillState = "estimated" | "received" | "paid";

export interface Bill {
	id: string;
	name: string;
	icon: LucideIcon;
	amountMinor: number;
	/** Day of December, either due or paid. */
	day: number;
	payer: string;
}

/** Bills visitors can act on in the phone. */
export const openBills: readonly Bill[] = [
	{ id: "gas", name: "Gas", icon: Flame, amountMinor: 27_000, day: 18, payer: "Vale" },
	{
		id: "comunes",
		name: "Gastos comunes",
		icon: Building2,
		amountMinor: 84_000,
		day: 20,
		payer: "ti",
	},
];

export const paidBills: readonly Bill[] = [
	{ id: "luz", name: "Luz", icon: Lightbulb, amountMinor: 55_200, day: 12, payer: "Nico" },
	{ id: "internet", name: "Internet", icon: Wifi, amountMinor: 25_500, day: 10, payer: "ti" },
	{ id: "agua", name: "Agua", icon: Droplets, amountMinor: 21_000, day: 8, payer: "Vale" },
	{ id: "arriendo", name: "Arriendo", icon: House, amountMinor: 690_000, day: 5, payer: "Nico" },
];

export const groceries: Bill = {
	id: "feria",
	name: "Feria",
	icon: ShoppingBasket,
	amountMinor: 42_000,
	day: 3,
	payer: "Vale",
};

export interface BudgetLine {
	id: string;
	name: string;
	icon: LucideIcon;
	spentMinor: number;
	pendingMinor: number;
	limitMinor: number;
}

const sum = (items: readonly { amountMinor: number }[]) =>
	items.reduce((total, item) => total + item.amountMinor, 0);

/** Three people live in the house and split its bills evenly, so one share is a third. */
export function budget(paid: ReadonlySet<string>, scope: "household" | "personal"): BudgetLine[] {
	const part = (amount: number) => (scope === "household" ? amount : Math.round(amount / 3));
	const rent = paidBills.filter(({ id }) => id === "arriendo");
	const services = [
		...paidBills.filter(({ id }) => id !== "arriendo"),
		...openBills.filter(({ id }) => paid.has(id)),
	];
	const pending = openBills.filter(({ id }) => !paid.has(id));
	return [
		{
			id: "arriendo",
			name: "Arriendo",
			icon: House,
			spentMinor: part(sum(rent)),
			pendingMinor: 0,
			limitMinor: part(690_000),
		},
		{
			id: "servicios",
			name: "Servicios",
			icon: Lightbulb,
			spentMinor: part(sum(services)),
			pendingMinor: part(sum(pending)),
			limitMinor: scope === "household" ? 220_000 : 75_000,
		},
		{
			id: "compras",
			name: "Compras",
			icon: ShoppingBasket,
			spentMinor: part(groceries.amountMinor),
			pendingMinor: 0,
			limitMinor: part(180_000),
		},
		{
			id: "muebles",
			name: "Muebles",
			icon: Armchair,
			spentMinor: 0,
			pendingMinor: 0,
			limitMinor: part(60_000),
		},
	];
}

/** What the household owes today, and what is left once Vale pays Nico for Cami. */
export const debts = { camiToNico: 18_400, valeToCami: 8_500 };
export const agreement = {
	valeToNico: debts.valeToCami,
	camiToNico: debts.camiToNico - debts.valeToCami,
};
