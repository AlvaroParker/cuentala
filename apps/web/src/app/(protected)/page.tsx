import Image from "next/image";
import mudanza from "@cuentala/brand/assets/mudanza.webp";
import { Plus } from "lucide-react";
import { cookies } from "next/headers";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { Page, SectionHeading } from "@/components/layout/page";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { ListRow, RowList } from "@/components/ui/list-row";
import { Notice } from "@/components/ui/notice";
import { EmailReminder } from "@/components/dashboard/email-reminder";
import { debtLabels, simplification } from "@/components/dashboard/debt-labels";
import {
	PersonalDebtOverview,
	UndatedPayments,
} from "@/components/dashboard/personal-debt-overview";
import { PersonalObligations } from "@/components/dashboard/personal-obligations";
import {
	PersonalSummaryCards,
	RecentExpenses,
	UpcomingBills,
} from "@/components/dashboard/personal-summary-cards";
import { UnsupportedCurrencyNotice } from "@/components/transfers/notice";
import { isAccountMailAvailable } from "@/lib/services/account-email";
import { requireHouseholdPage } from "@/lib/auth/page";
import { getDashboardSummary } from "@/lib/db/dashboard";
import { pendingRedirect } from "@/lib/db/settlements";
import { getSettlementSimulation } from "@/lib/db/settlement-simulation";
import { getMySpendingReport } from "@/lib/db/spending-insights";
import { calendarMonthBounds, calendarMonthIndex } from "@/lib/util/spending-insights";
import { canManageHousehold } from "@/lib/const/roles";
import { listWaitingDepartures } from "@/lib/db/departures";
import { listHouseholdBills } from "@/lib/db/household-bills";
import { listExpenseKinds } from "@/lib/db/expense-kinds";
import { listExpenses } from "@/lib/db/expenses";
import { findBankTransferDetailsByParticipantIds } from "@/lib/db/bank-accounts";
import { findUnappliedMoney, paymentCredits } from "@/lib/db/transfer-history";
import { formatMoney } from "@/lib/util/format";
import { santiagoDate } from "@/lib/util/calendar";

function FirstVisit({ canInvite }: { canInvite: boolean }) {
	return (
		<div className="flex flex-wrap items-center justify-center gap-6 md:gap-14">
			<Image
				src={mudanza}
				width={1024}
				height={710}
				loading="eager"
				unoptimized
				alt="Una llave, una boleta y una ampolleta llevan un sofá a la casa nueva."
				className="h-auto w-[560px] max-w-full mix-blend-multiply"
			/>
			<div className="grid w-full max-w-[430px] min-w-0 gap-4 md:justify-items-start">
				<h1 className="font-display text-[2.0625rem] leading-[1.08] md:text-[2.875rem]">
					Casa nueva, cuentas claras.
				</h1>
				<p className="text-ink-muted text-[1.0625rem] leading-normal">
					Anota lo primero que pagaste y elige con quién dividirlo. Desde ahí llevamos la cuenta de
					quién le debe a quién.
				</p>
				<ButtonLink href="/expenses/new">
					<Plus aria-hidden size={18} />
					Agregar el primer gasto
				</ButtonLink>
				{canInvite && (
					<ButtonLink variant="text" arrow href="/settings/users#household-invitations-title">
						Invitar a quienes viven contigo
					</ButtonLink>
				)}
			</div>
		</div>
	);
}

export default async function DashboardPage() {
	const { account, actor, recoveryEmailVerified } = await requireHouseholdPage();
	const { householdId, participantId } = actor;
	const today = santiagoDate();
	const month = today.slice(0, 7);
	const summary = getDashboardSummary({
		currentParticipantId: participantId,
		householdId,
		includeItemized: true,
	});
	const [
		result,
		waiting,
		review,
		settlement,
		unapplied,
		bills,
		kinds,
		spending,
		preferences,
		bank,
		emptyHouse,
	] = await Promise.all([
		summary,
		listWaitingDepartures(participantId),
		pendingRedirect(actor),
		getSettlementSimulation(actor),
		findUnappliedMoney(actor),
		listHouseholdBills(householdId, month),
		listExpenseKinds(householdId),
		getMySpendingReport(householdId, calendarMonthBounds(calendarMonthIndex(today)), participantId),
		cookies(),
		summary.then((s) =>
			s.ok
				? findBankTransferDetailsByParticipantIds(
						householdId,
						s.val.debtsByParticipant
							.filter((d) => d.amountOwedMinor > 0 && !d.unsupportedCurrency)
							.map((d) => d.participant.id),
					)
				: null,
		),
		// A new member may have no personal purchases in a house with active expenses.
		summary.then(async (s) => {
			if (!s.ok || s.val.recentExpenses.length) return false;
			const history = await Promise.all([
				listExpenses({ pageSize: 1 }, { householdId }),
				listExpenses({ pageSize: 1, state: "deleted" }, { householdId }),
			]);
			return history.every((page) => page.ok && !page.val.expenses.length);
		}),
	]);
	if (waiting.err || result.err || unapplied.err || !bank?.ok)
		throw new Error("Could not load dashboard.");
	const dashboard = result.val;
	const debts = dashboard.debtsByParticipant;
	const simulation = settlement.ok ? settlement.val : null;
	const credits = simulation
		? simulation.credits.map(({ creditorId, amountMinor }) => ({
				id: creditorId,
				name: simulation.names.get(creditorId) ?? "Exintegrante",
				amountMinor,
			}))
		: await paymentCredits(actor);
	const remindAboutEmail =
		!recoveryEmailVerified &&
		isAccountMailAvailable() &&
		preferences.get("depto-email-reminder")?.value !== account.id;
	const agreement = simulation?.agreements.find((a) => a.id === review?.id);
	const recipient = agreement?.recipientId && simulation?.names.get(agreement.recipientId);
	const mixed = debts.some((d) => d.unsupportedCurrency);
	const notices = (
		<div className="mb-7 grid gap-3 empty:hidden">
			{review && (
				<Notice
					tone="pending"
					title="Antes de volver a pagar, revisa si ya hiciste la transferencia acordada."
					action={
						<ButtonLink variant="text" arrow href={`/settlements/${encodeURIComponent(review.id)}`}>
							Revisar pago acordado
						</ButtonLink>
					}
				>
					{agreement && recipient && (
						<>
							Son {formatMoney(agreement.amountMinor)} para {recipient}.
						</>
					)}
				</Notice>
			)}
			{mixed && <UnsupportedCurrencyNotice />}
			{waiting.val.map(({ id, name, participantId: leaving }) => (
				<Notice
					key={id}
					action={
						<ButtonLink variant="text" arrow href={`/departures/${encodeURIComponent(id)}`}>
							Ver la propuesta
						</ButtonLink>
					}
				>
					<strong>
						{leaving === participantId
							? "Hay una propuesta de tu salida por responder."
							: `Hay una propuesta de la salida de ${name} por responder.`}
					</strong>
				</Notice>
			))}
			{remindAboutEmail && <EmailReminder accountId={account.id} />}
		</div>
	);
	const first =
		emptyHouse &&
		!debts.length &&
		!credits.length &&
		!Object.keys(unapplied.val).length &&
		bills.ok &&
		!bills.val.bills.length &&
		!review &&
		!waiting.val.length;
	return (
		<HouseholdMain accountId={actor.userId} householdId={householdId}>
			{first ? (
				<div className="mx-auto w-[calc(100%-40px)] max-w-[1080px] pt-[22px] pb-8 max-[340px]:w-[calc(100%-28px)] md:pt-10">
					{notices}
					<FirstVisit canInvite={canManageHousehold(actor.householdRole)} />
				</div>
			) : (
				<Page
					title={`Hola, ${account.displayName}.`}
					actions={
						<ButtonLink href="/expenses/new" className="hidden md:inline-flex">
							<Plus aria-hidden size={18} />
							Agregar gasto
						</ButtonLink>
					}
				>
					{notices}
					<div className="grid grid-cols-1 gap-9 [overflow-wrap:anywhere] md:grid-cols-2 md:grid-rows-[auto_1fr] md:gap-x-14">
						<div className="grid min-w-0 content-start gap-9">
							<PersonalDebtOverview
								debts={debts}
								viewerId={participantId}
								labels={simulation ? debtLabels(simulation, participantId, debts) : undefined}
								hint={
									simulation && !review
										? simplification(
												simulation,
												participantId,
												debts.find((d) => d.amountOwedMinor),
											)
										: undefined
								}
							/>
							{credits.length > 0 && (
								<section aria-labelledby="credit-title">
									<SectionHeading id="credit-title">Saldo a favor</SectionHeading>
									<p className="text-ink-muted my-2 text-[.9375rem]">
										Se descuenta solo de tus próximos gastos con cada persona.
									</p>
									<RowList>
										{credits.map(({ id, name, amountMinor }) => (
											<ListRow
												key={id}
												leading={<Avatar participantId={id} name={name} size={40} />}
												title={"Con " + name}
												amount={formatMoney(amountMinor)}
											/>
										))}
									</RowList>
								</section>
							)}
						</div>
						<div className="grid min-w-0 content-start gap-9 md:row-span-2">
							{bills.ok ? (
								<UpcomingBills
									bills={bills.val.bills}
									kinds={kinds.ok ? kinds.val : []}
									today={today}
								/>
							) : (
								<Notice
									tone="pending"
									action={
										<ButtonLink href="/household/bills" variant="text" arrow>
											Ver cuentas
										</ButtonLink>
									}
								>
									No pudimos cargar los vencimientos.
								</Notice>
							)}
							<RecentExpenses expenses={dashboard.recentExpenses} viewerId={participantId} />
							<PersonalSummaryCards spending={spending.ok ? spending.val : null} />
						</div>
						<div className="min-w-0 self-start">
							<PersonalObligations summary={dashboard}>
								<UndatedPayments
									bankTransferDetailsByParticipantId={bank.val}
									debts={debts}
									unappliedByParticipantId={unapplied.val}
								/>
							</PersonalObligations>
							<div className="flex flex-wrap gap-x-5">
								{!dashboard.amountDueToMeMinor && (
									<ButtonLink variant="text" href="/transfers" arrow>
										Ver pagos
									</ButtonLink>
								)}
								<ButtonLink variant="text" arrow href="/settlements">
									Simplificar deudas
								</ButtonLink>
							</div>
						</div>
					</div>
				</Page>
			)}
		</HouseholdMain>
	);
}
