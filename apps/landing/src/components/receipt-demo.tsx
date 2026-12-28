"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@cuentala/ui/avatar";
import { Button } from "@cuentala/ui/button";
import { FilterChips } from "@cuentala/ui/filter-chips";
import { formatMoney } from "@cuentala/ui/money";
import { SplitBar } from "@cuentala/ui/split-bar";
import { splitAmount } from "@cuentala/ui/split-amount";
import { names, people, type PersonId } from "@/lib/people";
import { type Product, receiptShares, sharers, togglePerson, welcome } from "@/lib/receipt";
import { SectionTitle } from "./section-title";

const bills = {
	super: { label: "Supermercado", heading: "el supermercado" },
	luz: { label: "Luz", heading: "la luz", amountMinor: 55_200 },
	arriendo: { label: "Arriendo", heading: "el arriendo", amountMinor: 690_000 },
} as const;

type BillId = keyof typeof bills;

const roommates = (count: number) => people.slice(0, count).map(({ id }) => id);

const START = 3;
const everyone = roommates(START);
const receipt: Product[] = [
	{ id: "pan", name: "Marraqueta, 1\u00a0kg", amountMinor: 2390, sharedBy: everyone },
	{ id: "palta", name: "Palta hass, 1\u00a0kg", amountMinor: 5990, sharedBy: ["cami", "vale"] },
	{
		id: "leche",
		name: "Leche descremada, 6\u00a0×\u00a01\u00a0L",
		amountMinor: 6840,
		sharedBy: everyone,
	},
	{ id: "detergente", name: "Detergente, 3\u00a0L", amountMinor: 8990, sharedBy: everyone },
	{ id: "papel", name: "Papel higiénico, 12\u00a0rollos", amountMinor: 7490, sharedBy: everyone },
	{
		id: "cerveza",
		name: "Cerveza, pack\u00a0de\u00a06",
		amountMinor: 5490,
		sharedBy: ["nico", "vale"],
	},
];

function question(bill: BillId) {
	return `Nico pagó ${bills[bill].heading}. ¿Cuánto le toca a cada uno?`;
}

export function ReceiptDemo() {
	const [bill, setBill] = useState<BillId>("super");
	const [count, setCount] = useState(START);
	/** How many people have been in the house at some point. */
	const [known, setKnown] = useState(START);
	const [products, setProducts] = useState(receipt);
	const present = roommates(count);

	function addPerson() {
		if (count === people.length) return;
		setCount(count + 1);
		if (count < known) return;
		setKnown(count + 1);
		setProducts(products.map((product) => welcome(product, people[count].id, present)));
	}

	const itemized = bill === "super";
	const total = itemized
		? products.reduce((sum, { amountMinor }) => sum + amountMinor, 0)
		: bills[bill].amountMinor;
	const equal = splitAmount(total, count);
	const shares = itemized
		? receiptShares(products, present)
		: new Map<string, number>(present.map((id, i) => [id, equal[i]]));
	const owed = total - (shares.get("nico") ?? 0);

	return (
		<section
			aria-labelledby="ejemplo-titulo"
			className="gutters scroll-mt-0 py-[60px] md:py-[104px]"
			id="ejemplo"
		>
			<div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
				{/* The longest question stays underneath, so the controls never move. */}
				<SectionTitle className="grid max-w-[15em] *:col-start-1 *:row-start-1" id="ejemplo-titulo">
					<span aria-hidden className="invisible select-none">
						{question("super")}
					</span>
					<span>{question(bill)}</span>
				</SectionTitle>
				<div aria-label="Personas en la casa" className="flex items-center gap-3.5" role="group">
					<Button
						aria-label="Una persona menos"
						className="size-12 min-h-0 p-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
						aria-disabled={count === 2 || undefined}
						onClick={() => setCount(Math.max(2, count - 1))}
					>
						<Minus aria-hidden size={20} />
					</Button>
					<p className="min-w-[104px] text-center text-[1.0625rem] font-bold" role="status">
						{count} personas
					</p>
					<Button
						aria-label="Una persona más"
						className="size-12 min-h-0 p-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
						aria-disabled={count === people.length || undefined}
						onClick={addPerson}
					>
						<Plus aria-hidden size={20} />
					</Button>
				</div>
			</div>
			<FilterChips
				className="mt-7 gap-2 md:mt-10"
				label="Elige una cuenta"
				options={(Object.keys(bills) as BillId[]).map((id) => ({
					label: bills[id].label,
					value: id,
				}))}
				value={bill}
				onChange={setBill}
			/>
			<SplitBar
				className="mt-7 md:mt-10"
				label="Cuánto le toca a cada persona"
				parts={people.slice(0, count).map(({ id, name }) => ({
					amountMinor: shares.get(id) ?? 0,
					name,
					participantId: id,
				}))}
				variant="display"
			/>
			<div
				aria-live="polite"
				className="mt-[18px] flex flex-wrap justify-between gap-x-10 gap-y-2 text-lg leading-[1.45] md:text-xl"
			>
				<p>
					Total <strong>{formatMoney(total)}</strong>.{" "}
					{itemized ? (
						"Cada persona paga lo que compartió."
					) : (
						<>
							A cada persona le {equal[0] === equal.at(-1) ? "toca" : "tocan"}{" "}
							<strong>
								{equal[0] === equal.at(-1)
									? formatMoney(equal[0])
									: `entre ${formatMoney(equal.at(-1) ?? 0)} y ${formatMoney(equal[0])}`}
							</strong>
							.
						</>
					)}
				</p>
				<p>
					A Nico le tienen que devolver{" "}
					<strong className="text-positive">{formatMoney(owed)}</strong>.
				</p>
			</div>
			{itemized && (
				<div className="border-line mt-10 border-t pt-7 md:mt-12 md:pt-8">
					<h3 className="text-xl font-bold">¿Quién comparte cada producto?</h3>
					<p className="text-ink-muted mt-1 text-[1.0625rem]">
						Toca una inicial para sumar o sacar a alguien. Cada producto queda con al menos una
						persona.
					</p>
					<ul className="mt-4 grid gap-x-14 lg:grid-cols-2">
						{products.map((product) => {
							const payers = sharers(product, present);
							return (
								<li
									className="border-line border-b py-3 md:grid md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center md:gap-x-4"
									key={product.id}
								>
									<div className="flex justify-between gap-4 leading-[1.35] font-bold md:contents">
										<p className="md:self-end">{product.name}</p>
										<p className="whitespace-nowrap md:row-span-2">
											{formatMoney(product.amountMinor)}
										</p>
									</div>
									{/* On narrow phones the price has its own line, so a longer one never moves the initials. */}
									<div className="flex items-center justify-between gap-x-2 max-[430px]:flex-col max-[430px]:items-stretch md:contents">
										<p className="text-ink-muted text-[.9375rem] md:col-start-1 md:row-start-2 md:self-start">
											{payers.length === 1
												? `Lo paga ${names.get(payers[0])}`
												: `${product.amountMinor % payers.length ? "unos " : ""}${formatMoney(Math.round(product.amountMinor / payers.length))} c/u`}
										</p>
										<div
											aria-label={`Quién comparte ${product.name}`}
											className="-mr-[3px] flex max-[430px]:mt-1 max-[430px]:-ml-[3px] md:col-start-3 md:row-span-2 md:row-start-1"
											role="group"
										>
											{people.slice(0, count).map((person) => (
												<ShareToggle
													key={person.id}
													name={person.name}
													participantId={person.id}
													last={payers.length === 1}
													on={payers.includes(person.id)}
													onToggle={() =>
														setProducts(
															products.map((item) =>
																item.id === product.id
																	? togglePerson(item, person.id, present)
																	: item,
															),
														)
													}
												/>
											))}
										</div>
									</div>
								</li>
							);
						})}
					</ul>
				</div>
			)}
		</section>
	);
}

function ShareToggle({
	name,
	participantId,
	on,
	last,
	onToggle,
}: {
	name: string;
	participantId: PersonId;
	on: boolean;
	last: boolean;
	onToggle: () => void;
}) {
	return (
		<button
			aria-disabled={(on && last) || undefined}
			aria-label={name}
			aria-pressed={on}
			className="group/share grid size-11 place-items-center rounded-full aria-disabled:cursor-not-allowed"
			onClick={onToggle}
			type="button"
		>
			<Avatar
				className="border-control group-hover/share:border-ink group-aria-pressed/share:border-ink border-2 border-dashed transition-[background-color,border-color] group-aria-pressed/share:border-solid group-[[aria-pressed=false]]/share:bg-transparent!"
				name={name}
				participantId={participantId}
				size={38}
			/>
		</button>
	);
}
