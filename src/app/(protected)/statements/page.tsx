import { Page } from "@/components/layout/page";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { MonthStepper } from "@/components/ui/month-stepper";
import { Notice } from "@/components/ui/notice";
import { formatMonth } from "@/lib/util/format";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
	StatementBalances,
	StatementMovements,
	StatementAdjustments,
} from "@/components/statements/monthly-statement";
import { StatementContents } from "@/components/statements/statement-position";
import { requireHouseholdPage } from "@/lib/auth/page";
import {
	getMonthlyStatement,
	InconsistentStatementCreditor,
	UnsupportedStatementCurrency,
} from "@/lib/db/monthly-statement";
import { santiagoDay, StatementMonth } from "@/lib/util/monthly-statement";

export const metadata: Metadata = { title: "Estado de cuenta" };

function MonthNavigation({ month }: { month: string }) {
	const date = new Date(month + "-01T00:00:00Z");
	const adjacent = (offset: number) => {
		const next = new Date(date);
		next.setUTCMonth(date.getUTCMonth() + offset);
		return "/statements?month=" + next.toISOString().slice(0, 7);
	};
	const label = formatMonth(month);
	return (
		<nav aria-label="Mes del estado de cuenta" className="min-w-0 max-md:w-full">
			<time className="sr-only" dateTime={month}>
				{label}
			</time>
			<MonthStepper
				label={label[0].toUpperCase() + label.slice(1)}
				previous={month === "1000-01" ? null : adjacent(-1)}
				next={month === "9999-12" ? null : adjacent(1)}
			/>
		</nav>
	);
}

export default async function StatementsPage({
	searchParams,
}: {
	searchParams: Promise<{ month?: string | string[] }>;
}) {
	const { actor } = await requireHouseholdPage();
	const current = santiagoDay(new Date()).slice(0, 7);
	const parsed = StatementMonth.safeParse((await searchParams).month ?? current);
	if (!parsed.success) redirect("/statements");
	const month = parsed.data;
	const result = await getMonthlyStatement(actor, month);
	const mismatch = result.err && result.val.cause instanceof InconsistentStatementCreditor;
	if (result.err && !mismatch && !(result.val.cause instanceof UnsupportedStatementCurrency))
		throw new Error("Could not load monthly statement.");
	if (result.ok && !result.val) redirect("/households");
	const statement = result.ok ? result.val : null;
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page back={{ href: "/", label: "Volver" }} title={null} className="[overflow-wrap:anywhere]">
				<header className="mb-5 flex flex-wrap items-center justify-between gap-3 md:mb-7">
					<div>
						<h1 className="font-display text-[2.0625rem] leading-[1.08] md:text-[2.875rem]">
							Estado de cuenta
						</h1>
						<p className="text-ink-muted mt-2 text-[.9375rem] md:text-base">
							Con los datos de hoy. Las correcciones cambian los meses anteriores.
						</p>
					</div>
					<div className="flex max-w-full flex-wrap items-center gap-x-4 max-md:w-full max-md:justify-end">
						<MonthNavigation month={month} />
						<Link
							href="/statements"
							scroll={false}
							aria-current={month === current ? "page" : undefined}
							className="aria-[current]:text-ink-muted inline-flex min-h-11 items-center text-[.9375rem] font-bold hover:underline"
						>
							Mes actual
						</Link>
					</div>
				</header>
				{statement ? (
					<StatementContents key={month}>
						<div className="grid grid-cols-1 items-start gap-8 text-[.9375rem] md:grid-cols-[minmax(0,1fr)_320px] md:gap-9 md:text-base lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14">
							<div className="grid min-w-0 gap-12">
								<StatementBalances statement={statement} />
								<StatementAdjustments statement={statement} />
							</div>
							<StatementMovements statement={statement} />
						</div>
					</StatementContents>
				) : (
					<Notice tone="pending" role="alert">
						{mismatch
							? "Una parte indica que se le debe a otra persona distinta de quien pagó el gasto. No podemos calcular el saldo con certeza."
							: "Hay gastos en otra moneda. Para no sumarlos como pesos chilenos, no mostramos este estado de cuenta."}{" "}
						Revisa los registros originales con quien administra la casa.
					</Notice>
				)}
			</Page>
		</HouseholdMain>
	);
}
