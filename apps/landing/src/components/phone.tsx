"use client";

import { ArrowLeft, BookOpen, House, type LucideIcon, Plus, ReceiptText, X } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import { type ReactNode, useEffect, useRef, useState } from "react";
import logo from "@cuentala/brand/assets/cuentala.svg";
import { Button } from "@cuentala/ui/button";
import { cn } from "@cuentala/ui/cn";
import type { BillState } from "@/lib/house";
import {
	AgreementScreen,
	BillsScreen,
	BudgetScreen,
	ExpensesScreen,
	HouseScreen,
	SummaryScreen,
} from "./phone-screens";

export type Screen = "resumen" | "gastos" | "casa" | "cuentas" | "presupuesto" | "acuerdo";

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
	const [proposed, setProposed] = useState(false);
	const body = useRef<HTMLDivElement>(null);
	const paid = new Set(Object.keys(bills).filter((id) => bills[id] === "paid"));
	const parent = parents[screen];

	useEffect(() => {
		if (body.current) body.current.scrollTop = 0;
	}, [screen]);

	const screens: Record<Screen, ReactNode> = {
		resumen: <SummaryScreen bills={bills} go={go} />,
		gastos: <ExpensesScreen paid={paid} />,
		casa: <HouseScreen paid={paid} go={go} />,
		cuentas: (
			<BillsScreen bills={bills} onChange={(id, state) => setBills({ ...bills, [id]: state })} />
		),
		presupuesto: <BudgetScreen paid={paid} go={go} />,
		acuerdo: <AgreementScreen proposed={proposed} onPropose={setProposed} />,
	};
	const active = screen === "acuerdo" ? "resumen" : (parent ?? screen);

	return (
		<div
			aria-label="Teléfono con la app de ejemplo"
			className={cn(
				"bg-paper text-ink relative h-[844px] w-[390px] flex-col overflow-hidden rounded-[34px] shadow-[0_0_0_9px_#37102a,0_34px_70px_rgb(30_6_18/50%)]",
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
				<AnimatePresence initial={false}>
					<m.div
						key={screen}
						className="px-5 pt-[22px] pb-8"
						initial={{ opacity: 0.3, y: 14 }}
						animate={{ opacity: 1, y: 0 }}
					>
						{screens[screen]}
					</m.div>
				</AnimatePresence>
			</div>
			<div
				aria-label="Navegación de ejemplo"
				className="border-line bg-surface flex shrink-0 gap-1 border-t px-2 pt-2 pb-3"
				role="group"
			>
				{tabs.slice(0, 2).map((item) => (
					<Tab key={item.screen} {...item} active={active} go={go} />
				))}
				<a className={cn(tab, "bg-ink text-surface hover:bg-accent-strong")} href="#ejemplo">
					<Plus aria-hidden size={22} />
					Agregar
				</a>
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
