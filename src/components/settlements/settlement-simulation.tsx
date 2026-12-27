import Link from "next/link";
import { ListRow, RowList } from "@/components/ui/list-row";
import type {
	SettlementOffer,
	SettlementSimulation,
	SimulationDebt,
} from "@/lib/db/settlement-simulation";

import { cn } from "@/lib/util/cn";
import { formatExpenseDate as date, formatMoney } from "@/lib/util/format";
import { SectionHeading } from "@/components/layout/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Panel } from "@/components/ui/panel";
import { BRAND } from "@/lib/const/brand";
import { AgreementStep, PeoplePair } from "./agreement-flow";
import { ProposeAgreement } from "./agreement-actions";
import { listNames, participantNames, relationText } from "./agreement-terms";
import { PlanDisclosure } from "./plan-disclosure";

type Props = { simulation: SettlementSimulation; viewerId: string };
type Context = Props & { debts: Map<string, SimulationDebt>; labels: Map<string, string> };

const hint = "text-ink-muted max-w-prose text-[.9375rem]";
const rowStyle = "px-0 md:px-0 max-[390px]:flex-wrap max-[390px]:[&>span:first-child]:basis-full";
const link = "decoration-line-strong hover:decoration-accent underline underline-offset-4";

const problemText = {
	currency:
		"Hay deudas en otra moneda. Para no sumarlas como pesos chilenos, no calculamos una simplificación.",
	creditor: "En al menos un gasto, las personas del reparto y las del pago no coinciden.",
	membership:
		"Hay deudas con personas sin acceso activo a la casa. Necesitaríamos su acuerdo para incluirlas.",
};

const list = new Intl.ListFormat("es", { type: "conjunction" });

function name({ simulation, viewerId }: Props, id: string) {
	return id === viewerId ? "Tú" : (simulation.names.get(id) ?? "Exintegrante");
}

/** Who owes or pays whom, conjugated for the reader. */
function relation(props: Props, debtorId: string, creditorId: string, verb: "debe" | "pagaría") {
	const strong = (id: string) => <strong className="font-semibold">{name(props, id)}</strong>;
	if (debtorId === props.viewerId)
		return (
			<>
				Le {verb}s a {strong(creditorId)}
			</>
		);
	if (creditorId === props.viewerId)
		return (
			<>
				{strong(debtorId)} te {verb}
			</>
		);
	return (
		<>
			{strong(debtorId)} le {verb} a {strong(creditorId)}
		</>
	);
}

/** Repeated purchases with the same name and day are told apart by their order. */
function expenseLabels(debts: SimulationDebt[]) {
	const groups = Map.groupBy(debts, (d) => d.expenseName + "\n" + d.expenseDate);
	const labels = new Map<string, string>();
	for (const group of groups.values()) {
		const order = new Map<string, number>();
		for (const { expenseId } of group) {
			if (!order.has(expenseId)) order.set(expenseId, order.size + 1);
		}
		for (const debt of group) {
			labels.set(
				debt.shareId,
				order.size > 1
					? `${debt.expenseName} (compra ${order.get(debt.expenseId)})`
					: debt.expenseName,
			);
		}
	}
	return labels;
}

/** A transfer can use just part of a share. Keep each source link distinct for Back. */
function ExpenseLink({
	context,
	debt,
	section,
}: {
	context: Context;
	debt: SimulationDebt;
	section: string;
}) {
	return (
		<Link
			data-statement-line={JSON.stringify([section, debt.shareId])}
			className={cn(link, "hover:text-accent-strong font-semibold before:absolute before:inset-0")}
			href={"/expenses/" + encodeURIComponent(debt.expenseId)}
			prefetch={false}
		>
			{context.labels.get(debt.shareId)}
		</Link>
	);
}

function DebtRows({ context }: { context: Context }) {
	return (
		<section aria-labelledby="current-debts" className="mt-7">
			<SectionHeading id="current-debts">Deudas actuales</SectionHeading>
			<RowList className="mt-2">
				{context.simulation.debts.map((debt) => (
					<ListRow
						key={debt.shareId}
						className={rowStyle}
						leading={
							<PeoplePair
								compact
								from={debt.debtorId}
								to={debt.creditorId}
								names={context.simulation.names}
							/>
						}
						title={relation(context, debt.debtorId, debt.creditorId, "debe")}
						description={
							<span className="relative flex min-h-11 items-center">
								<span>
									<ExpenseLink context={context} debt={debt} section="debts" /> ·{" "}
									{date(debt.expenseDate)}
								</span>
							</span>
						}
						amount={formatMoney(debt.remainingMinor, debt.currency)}
					/>
				))}
			</RowList>
		</section>
	);
}

function Sources({ context, paths }: { context: Context; paths: SettlementOffer[] }) {
	return paths.map((path) => {
		const group = JSON.stringify(path.shareIds);
		const ids = path.requiredAgreementParticipantIds;
		const names = participantNames(ids, context.viewerId, (id) => name(context, id));
		return (
			<span className="block" key={JSON.stringify(path.shareIds)}>
				{ids.length > 0 && (
					<span className="block">Tendrían que estar de acuerdo {listNames(names)}.</span>
				)}
				{path.shareIds.map((id) => {
					const debt = context.debts.get(id)!;
					return (
						<span className="relative flex min-h-11 items-center" key={id}>
							<span>
								<ExpenseLink context={context} debt={debt} section={group} /> ·{" "}
								{date(debt.expenseDate)} · {formatMoney(path.amountMinor)}
								{path.amountMinor !== debt.remainingMinor &&
									" de " + formatMoney(debt.remainingMinor)}
							</span>
						</span>
					);
				})}
			</span>
		);
	});
}

/** The proposed amount is the amount of one transfer or one cycle. */
function OfferAction({
	context,
	offer,
	secondary,
}: {
	context: Context;
	offer: SettlementOffer;
	secondary?: boolean;
}) {
	const { viewerId } = context;
	const who = (id: string) => name(context, id);
	const money = formatMoney(offer.amountMinor);
	if (offer.agreementId)
		return (
			<p className="mt-2 leading-5">
				Ya hay una propuesta abierta para estas deudas.{" "}
				<Link
					className={cn(link, "text-accent-strong inline-flex min-h-11 items-center font-semibold")}
					href={`/settlements/${encodeURIComponent(offer.agreementId)}`}
					prefetch={false}
				>
					Ver propuesta abierta
				</Link>
			</p>
		);
	if (offer.blocked)
		return (
			<p className="text-ink-muted mt-2 max-w-prose leading-5">
				{offer.blocked === "unverified"
					? "No podemos comprobar todos los pagos registrados en estas deudas."
					: "Uno de estos gastos tiene una propuesta en curso. Revisa los saldos cuando se resuelva."}
			</p>
		);
	if (!offer.token) return null;
	const lines = offer.shareIds.map((id) => context.debts.get(id)!);
	const recipient = lines.at(-1)!.creditorId;
	const redirect = lines[0].debtorId !== recipient;
	const ids = offer.requiredAgreementParticipantIds;
	const participants = participantNames(ids, viewerId, who);
	return (
		<div className="mt-3">
			<ProposeAgreement
				amountMinor={offer.amountMinor}
				context={`de ${money} entre ${listNames(participants)}`}
				kind={redirect ? "redirect" : "offset"}
				recipient={redirect ? who(recipient) : undefined}
				others={ids.filter((id) => id !== viewerId).map(who)}
				secondary={secondary}
				participants={participants}
				terms={lines.map((debt) => ({
					shareId: debt.shareId,
					relation: relationText(debt.debtorId, debt.creditorId, viewerId, who),
					expense: context.labels.get(debt.shareId)!,
					date: date(debt.expenseDate),
					change: `De ${formatMoney(debt.remainingMinor)} a ${formatMoney(debt.remainingMinor - offer.amountMinor)}`,
				}))}
				token={offer.token}
			/>
		</div>
	);
}

function PersonalTotals({ context }: { context: Context }) {
	const { simulation, viewerId } = context;
	const owed = simulation.debts.filter((d) => d.debtorId === viewerId);
	const due = simulation.debts.filter((d) => d.creditorId === viewerId);
	if (!owed.length && !due.length) return null;
	const total = (debts: SimulationDebt[]) => debts.reduce((n, d) => n + d.remainingMinor, 0);
	const net = total(due) - total(owed);
	return (
		<p className="mt-4">
			{owed.length > 1 && <>Debes {formatMoney(total(owed))} en total. </>}
			{due.length > 1 && <>Te deben {formatMoney(total(due))} en total. </>}
			{net === 0 ? (
				"En la simulación no tienes un pago neto."
			) : (
				<>
					En la simulación {net < 0 ? "pagarías" : "recibirías"} en total{" "}
					<strong>{formatMoney(Math.abs(net))}</strong>.
				</>
			)}
		</p>
	);
}

function Credits({ context }: { context: Context }) {
	const { credits } = context.simulation;
	if (!credits.length) return null;
	return (
		<p className={cn(hint, "mt-3")}>
			Tienes saldo a favor de{" "}
			{list.format(
				credits.map((c) => `${formatMoney(c.amountMinor)} con ${name(context, c.creditorId)}`),
			)}
			. Se aplica a gastos futuros y queda fuera de estos cálculos.
		</p>
	);
}

function PaymentLine({
	context,
	from,
	to,
	amount,
	label,
}: {
	context: Context;
	from: string;
	to: string;
	amount: number;
	label?: string;
}) {
	const { viewerId, simulation } = context;
	const text =
		from === viewerId
			? "Tú le pagas a " + name(context, to)
			: to === viewerId
				? name(context, from) + " te paga a ti"
				: name(context, from) + " le paga a " + name(context, to);
	return (
		<li className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-2 py-3.5">
			<PeoplePair from={from} to={to} names={simulation.names} />
			<span className="min-w-0 flex-1 text-[.9375rem] leading-[1.4] max-[360px]:basis-1/2">
				{label ?? text}
			</span>
			<strong className="ml-auto text-lg tabular-nums">{formatMoney(amount)}</strong>
		</li>
	);
}

function Overview({ context, flow }: { context: Context; flow: SettlementOffer }) {
	const { simulation, viewerId } = context;
	const { debts, plan } = simulation;
	if (!plan) return null;

	const lines = flow.shareIds.map((id) => context.debts.get(id)!);
	const first = lines[0];
	const last = lines.at(-1);
	const redirected = first && last && first.debtorId !== last.creditorId;
	// Only describe a single difference when these two shares are the entire plan.
	const middle =
		redirected && debts.length === 2 && lines.length === 2 && first.creditorId === viewerId
			? {
					payer: first.debtorId,
					recipient: last.creditorId,
					remaining: last.remainingMinor - flow.amountMinor,
					discount: flow.amountMinor,
				}
			: null;
	const payer = redirected ? first.debtorId : null;
	const proposes = !!flow.token;
	const others = flow.requiredAgreementParticipantIds.filter((id) => id !== (payer ?? viewerId));
	const pairTotals = Map.groupBy(debts, (d) => JSON.stringify([d.debtorId, d.creditorId]));
	const today = [...pairTotals.values()].sort(
		([a], [b]) => Number(b.debtorId === viewerId) - Number(a.debtorId === viewerId),
	);
	const transfers = [...plan.transfers].sort(
		(a, b) => Number(b.paths[0].shareIds.length > 1) - Number(a.paths[0].shareIds.length > 1),
	);
	const heading = middle
		? `${name(context, middle.payer)} te debe a ti y tú le debes a ${name(context, middle.recipient)}. Si ${name(context, middle.payer)} le transfiere directo, ${middle.remaining > 0 ? "tú solo pagas la diferencia." : "tu deuda con " + name(context, middle.recipient) + " baja en " + formatMoney(middle.discount) + "."}`
		: "Revisa cómo podrían pagar las deudas de hoy. Para cambiar a quién le pagas o compensar deudas, todos los involucrados tienen que aceptar.";
	return (
		<>
			<p className="text-ink-muted -mt-2 mb-[22px] max-w-[610px] text-[.9375rem] md:-mt-5 md:mb-8 md:text-[1.0625rem]">
				{heading}
			</p>
			<div className="grid items-start gap-8 md:grid-cols-2 md:gap-10 lg:grid-cols-[520px_minmax(0,1fr)]">
				<div className="grid min-w-0 gap-6">
					<section aria-labelledby="today">
						<SectionHeading id="today">Hoy</SectionHeading>
						<ul className="border-line divide-line mt-2.5 divide-y border-t">
							{today.map((group) => (
								<PaymentLine
									key={group[0].shareId}
									context={context}
									from={group[0].debtorId}
									to={group[0].creditorId}
									amount={group.reduce((sum, d) => sum + d.remainingMinor, 0)}
								/>
							))}
						</ul>
					</section>
					<Panel tone="blush" className="px-[18px] pt-5 pb-2 md:pt-6 md:pb-3.5">
						<SectionHeading>Con acuerdo</SectionHeading>
						<ul className="divide-line-strong border-line-strong mt-2.5 divide-y border-t">
							{transfers.map((t) => (
								<PaymentLine
									key={t.paths[0].shareIds.join(":")}
									context={context}
									from={t.debtorId}
									to={t.creditorId}
									amount={t.amountMinor}
									label={
										middle &&
										t.debtorId === viewerId &&
										t.creditorId === middle.recipient &&
										t.amountMinor === middle.remaining
											? "Tú pagas la diferencia"
											: undefined
									}
								/>
							))}
							{plan.offsets.map((o) => (
								<li key={o.shareIds.join(":")} className="py-3.5">
									<strong>Compensación de {formatMoney(o.amountMinor)} por deuda</strong>
									<p>
										Entre{" "}
										{listNames(
											participantNames(o.requiredAgreementParticipantIds, viewerId, (id) =>
												name(context, id),
											),
										)}
										. Sin transferencia.
									</p>
								</li>
							))}
						</ul>
					</Panel>
				</div>
				<section className="min-w-0">
					<SectionHeading>Cómo sigue</SectionHeading>
					{flow.agreementId || flow.blocked ? (
						<OfferAction context={context} offer={flow} />
					) : (
						<>
							<ol className="mt-4 grid gap-4">
								<AgreementStep
									step={1}
									current
									title={
										proposes
											? "Propones el acuerdo"
											: payer
												? name(context, payer) + " propone el acuerdo"
												: "Se propone cada acuerdo por separado"
									}
								>
									La simulación no cambia los saldos.
								</AgreementStep>
								<AgreementStep
									step={2}
									title={
										proposes
											? listNames(others.map((id) => name(context, id))) +
												(others.length === 1 ? " acepta" : " aceptan")
											: "Todos los involucrados aceptan"
									}
								>
									{redirected || transfers.length
										? "Nadie debe transferir antes de que acepten todos."
										: "Cada persona debe aceptar la compensación."}
								</AgreementStep>
								<AgreementStep
									step={3}
									title={
										payer
											? payer === viewerId
												? "Transfieres y lo confirmas"
												: name(context, payer) + " transfiere y lo confirma"
											: transfers.length
												? "Quien transfiere confirma el pago"
												: "Se descuentan las deudas"
									}
								>
									{payer
										? "Recién ahí bajan las deudas."
										: transfers.length
											? "Cada pago acordado se descuenta al confirmarlo. Las compensaciones se aplican al aceptar todos."
											: "La compensación se aplica automáticamente cuando todos aceptan."}
								</AgreementStep>
							</ol>
							<OfferAction context={context} offer={flow} />
						</>
					)}
				</section>
			</div>
		</>
	);
}

function OptionRows({ context, offers }: { context: Context; offers: SettlementOffer[] }) {
	return (
		<section aria-labelledby="options">
			<SectionHeading id="options">Acuerdos posibles</SectionHeading>
			<p className="mt-2">
				Espera el acuerdo antes de pagarle a otra persona. Si dos propuestas comparten un gasto,
				elige cuál proponer primero.
			</p>
			<RowList className="mt-3">
				{offers.map((offer) => {
					const from = context.debts.get(offer.shareIds[0])!;
					const recipient = context.debts.get(offer.shareIds.at(-1)!)!.creditorId;
					const offset = from.debtorId === recipient;
					const participants = participantNames(
						offer.requiredAgreementParticipantIds,
						context.viewerId,
						(id) => name(context, id),
					);
					return (
						<ListRow
							key={JSON.stringify(offer.shareIds)}
							className={rowStyle}
							leading={
								<PeoplePair
									compact
									from={from.debtorId}
									to={offset ? from.creditorId : recipient}
									names={context.simulation.names}
								/>
							}
							title={
								offset
									? "Compensación sin transferencia"
									: relation(context, from.debtorId, recipient, "pagaría")
							}
							description={
								<>
									Entre {listNames(participants)} ·{" "}
									{offer.shareIds.map((id) => context.labels.get(id)).join(", ")}
								</>
							}
							amount={formatMoney(offer.amountMinor)}
							status={offset ? "Por deuda" : undefined}
							actions={
								offer.token || offer.blocked || offer.agreementId ? (
									// A list of equal choices has no main one.
									<OfferAction context={context} offer={offer} secondary />
								) : undefined
							}
						/>
					);
				})}
			</RowList>
		</section>
	);
}

function Plan({ context }: { context: Context }) {
	const { simulation, viewerId } = context;
	const plan = simulation.plan!;
	const pairs = new Set(simulation.debts.map((d) => JSON.stringify([d.debtorId, d.creditorId])))
		.size;
	const involved = (t: { debtorId: string; creditorId: string }) =>
		Number(t.debtorId === viewerId || t.creditorId === viewerId);
	const transfers = plan.transfers.toSorted((a, b) => involved(b) - involved(a));
	const offers = [
		...plan.offsets,
		...transfers.flatMap((t) => t.paths.filter((p) => p.shareIds.length > 1)),
	];
	return (
		<>
			{offers.length === 1 ? (
				<Overview context={context} flow={offers[0]} />
			) : (
				<OptionRows context={context} offers={offers} />
			)}
			<PlanDisclosure summary="Ver todas las transferencias y deudas">
				<section aria-labelledby="suggested-transfers">
					{transfers.length > 0 && (
						<p className="mb-4 font-semibold">Espera el acuerdo antes de pagarle a otra persona.</p>
					)}
					<SectionHeading id="suggested-transfers">Transferencias sugeridas</SectionHeading>
					<p className={cn(hint, "mt-2")}>
						{transfers.length === pairs
							? `Seguirían siendo ${pairs} transferencias. Quien debe y a la vez tiene que cobrar podría pagar o recibir solo la diferencia.`
							: !transfers.length
								? "Si todos aceptaran, no haría falta transferir dinero."
								: transfers.length > pairs
									? `Esta opción necesita ${transfers.length} transferencias por separado. Pagar las deudas actuales requiere ${pairs}.`
									: `Con un acuerdo, la casa podría pasar de ${pairs} transferencias a ${transfers.length}.`}
						{transfers.length > 0 && (
							<>
								{" "}
								Revisa cada pago por separado, aunque vaya a la misma persona. {BRAND.name} no mueve
								plata.
							</>
						)}
					</p>
					{transfers.length > 0 && (
						<RowList className="mt-3">
							{transfers.map((t) => (
								<ListRow
									key={JSON.stringify(t.paths[0].shareIds)}
									className={rowStyle}
									leading={
										<PeoplePair
											compact
											from={t.debtorId}
											to={t.creditorId}
											names={simulation.names}
										/>
									}
									title={relation(context, t.debtorId, t.creditorId, "pagaría")}
									amount={formatMoney(t.amountMinor)}
									description={<Sources context={context} paths={t.paths} />}
								/>
							))}
						</RowList>
					)}
				</section>
				{plan.offsets.length > 0 && (
					<section className="mt-7">
						<SectionHeading>Compensaciones sin transferir dinero</SectionHeading>
						<RowList className="mt-2">
							{plan.offsets.map((o) => {
								const first = context.debts.get(o.shareIds[0])!;
								return (
									<ListRow
										key={JSON.stringify(o.shareIds)}
										className={rowStyle}
										leading={
											<PeoplePair
												compact
												from={first.debtorId}
												to={first.creditorId}
												names={simulation.names}
											/>
										}
										title="Descuento por deuda"
										amount={formatMoney(o.amountMinor)}
										description={<Sources context={context} paths={[o]} />}
									/>
								);
							})}
						</RowList>
					</section>
				)}
				<DebtRows context={context} />
				<PersonalTotals context={context} />
				<Credits context={context} />
			</PlanDisclosure>
		</>
	);
}

export function SettlementSimulationView(props: Props) {
	const { simulation } = props;
	const { debts, plan } = simulation;
	const context: Context = {
		...props,
		debts: new Map(debts.map((d) => [d.shareId, d])),
		labels: expenseLabels(debts),
	};
	const simplifies =
		!!plan &&
		(plan.offsets.length > 0 ||
			plan.transfers.some((t) => t.paths.some((p) => p.shareIds.length > 1)));

	if (simulation.problems.length) {
		return (
			<>
				<Notice tone="pending" role="alert">
					<p className="font-semibold">No podemos simular una simplificación.</p>
					<ul className="mt-1 grid gap-1 leading-5">
						{simulation.problems.map((problem) => (
							<li key={problem}>{problemText[problem]}</li>
						))}
					</ul>
					<p className="mt-1 leading-5">
						Revisa los registros originales con quien administra la casa.
					</p>
				</Notice>
				<Credits context={context} />
				{debts.length > 0 && (
					<PlanDisclosure summary={"Ver deudas actuales (" + debts.length + ")"} open>
						<DebtRows context={context} />
					</PlanDisclosure>
				)}
			</>
		);
	}

	if (!debts.length) {
		return (
			<>
				<EmptyState
					illustration="ampolleta"
					title="Lo más simple es pagar directo"
					description="No hay deudas pendientes en la casa. No hay nada que simplificar."
				/>
				<Credits context={context} />
			</>
		);
	}

	if (simplifies) return <Plan context={context} />;
	return (
		<>
			<EmptyState
				illustration="ampolleta"
				title="Lo más simple es pagar directo"
				description="Con las deudas de hoy no hay nada que simplificar."
			/>
			<Credits context={context} />
			<PersonalTotals context={context} />
			<PlanDisclosure summary={"Ver deudas actuales (" + debts.length + ")"} open>
				<DebtRows context={context} />
			</PlanDisclosure>
		</>
	);
}
