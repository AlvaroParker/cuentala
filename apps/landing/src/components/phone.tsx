"use client";

import { ArrowLeft, BookOpen, House, type LucideIcon, Plus, ReceiptText, X } from "lucide-react";
import Image from "next/image";
import { type ReactNode, useEffect, useRef, useState } from "react";
import logo from "@cuentala/brand/assets/cuentala.svg";
import { Button } from "@cuentala/ui/button";
import { cn } from "@cuentala/ui/cn";
import type { BillState } from "@/lib/house";
import {
	AddScreen,
	AgreementScreen,
	BillsScreen,
	BudgetScreen,
	ExpensesScreen,
	HouseScreen,
	SummaryScreen,
} from "./phone-screens";

export type Screen =
	"resumen" | "gastos" | "casa" | "cuentas" | "presupuesto" | "acuerdo" | "agregar";

/** Screens reached from another one show a way back, as they do in the app. */
const parents: Partial<Record<Screen, Screen>> = {
	cuentas: "casa",
	presupuesto: "casa",
	acuerdo: "resumen",
};

const tabs: readonly { screen: Screen; label: string; icon: LucideIcon }[] = [
	{ screen: "resumen", label: "Resumen", icon: House },
	{ screen: "gastos", label: "Gastos", icon: ReceiptText },
	{ screen: "casa", label: "Casa", icon: BookOpen },
];

const tab =
	"flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 rounded-[14px] text-[.8125rem] leading-[1.2] font-bold active:scale-[.98]";

export function Phone({
	screen,
	onScreenChange: go,
	className,
}: {
	screen: Screen;
	onScreenChange: (screen: Screen) => void;
	className?: string;
}) {
	const [bills, setBills] = useState<Record<string, BillState>>({
		comunes: "estimated",
		gas: "received",
	});
	const body = useRef<HTMLDivElement>(null);
	const parent = parents[screen];

	const shown = useRef(screen);
	useEffect(() => {
		if (!body.current || shown.current === screen) return;
		shown.current = screen;
		body.current.scrollTop = 0;
		// The button that opened this screen went away with the last one.
		if (document.activeElement === document.body)
			body.current.querySelector("h3")?.focus({ preventScroll: true });
	}, [screen]);

	const screens: Record<Screen, ReactNode> = {
		resumen: <SummaryScreen bills={bills} go={go} />,
		gastos: <ExpensesScreen />,
		casa: <HouseScreen bills={bills} go={go} />,
		cuentas: (
			<BillsScreen bills={bills} onChange={(id, state) => setBills({ ...bills, [id]: state })} />
		),
		presupuesto: <BudgetScreen go={go} />,
		acuerdo: <AgreementScreen />,
		agregar: <AddScreen />,
	};
	const active = parent ? "casa" : screen;

	return (
		<div
			aria-label="Teléfono con la app de ejemplo"
			className={cn(
				"bg-paper text-ink [&_.bg-ink_:focus-visible]:outline-blush! [&_:focus-visible]:outline-danger! relative h-[844px] w-[390px] flex-col overflow-hidden rounded-[34px] shadow-[0_0_0_9px_#37102a,0_34px_70px_rgb(30_6_18/50%)]",
				className,
			)}
			role="region"
		>
			<div className="bg-blush flex min-h-[62px] shrink-0 items-center justify-between gap-3 px-5">
				{parent ? (
					<>
						<Button className="text-base" variant="text" onClick={() => go(parent)}>
							<ArrowLeft aria-hidden size={18} />
							Volver
						</Button>
						<Button
							aria-label="Cerrar y volver al resumen"
							className="-mr-2.5 size-11 p-0"
							size="sm"
							variant="ghost"
							onClick={() => go("resumen")}
						>
							<X aria-hidden size={20} />
						</Button>
					</>
				) : (
					<>
						<Image alt="" className="h-auto w-[128px]" src={logo} width={557} height={104} />
						<span className="flex items-center gap-[7px] text-[.9375rem] font-bold">
							<House aria-hidden size={18} />
							Casa Ñuñoa
						</span>
					</>
				)}
			</div>
			<div
				aria-label="Pantalla de ejemplo"
				className="min-h-0 flex-1 [scrollbar-width:thin] overflow-y-auto overscroll-contain focus-visible:-outline-offset-3"
				ref={body}
				role="group"
				tabIndex={0}
			>
				<div key={screen} className="animate-rise px-5 pt-[22px] pb-8">
					{screens[screen]}
				</div>
			</div>
			<div
				aria-label="Navegación de ejemplo"
				className="border-line bg-surface flex shrink-0 gap-1 border-t px-2 pt-2 pb-3"
				role="group"
			>
				{tabs.slice(0, 2).map((item) => (
					<Tab key={item.screen} {...item} active={active} go={go} />
				))}
				<button
					aria-current={screen === "agregar" || undefined}
					className={cn(tab, "bg-ink text-surface hover:bg-accent-strong")}
					onClick={() => go("agregar")}
					type="button"
				>
					<Plus aria-hidden size={22} />
					Agregar
				</button>
				{tabs.slice(2).map((item) => (
					<Tab key={item.screen} {...item} active={active} go={go} />
				))}
			</div>
		</div>
	);
}

function Tab({
	screen,
	label,
	icon: Icon,
	active,
	go,
}: (typeof tabs)[number] & { active: Screen; go: (screen: Screen) => void }) {
	return (
		<button
			aria-current={active === screen || undefined}
			className={cn(tab, "hover:bg-blush aria-current:bg-paper-strong")}
			onClick={() => go(screen)}
			type="button"
		>
			<Icon aria-hidden size={21} />
			{label}
		</button>
	);
}
