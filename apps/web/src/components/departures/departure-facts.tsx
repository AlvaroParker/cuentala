import { CancelDeparture } from "@/components/departures/cancel-departure";
import { DepartureDayForm } from "@/components/departures/departure-day-form";
import { Disclosure } from "@/components/ui/disclosure";
import { nameOf, type Names } from "@/components/departures/parts";
import type { Departure, DepartureEvent } from "@/lib/types/departure";
import { shortDate } from "@/components/payments/short-date";
import { formatExpenseDate } from "@/lib/util/format";
import { santiagoDay } from "@/lib/util/monthly-statement";

interface DepartureFactsProps {
	accessEndedAt: string | null;
	canManage: boolean;
	departure: Departure | null;
	events: DepartureEvent[];
	former: boolean;
	names: Names;
}

/** Losing access and the last day of residence are separate facts. */
export function departureSummary(
	departure: Departure | null,
	accessEndedAt: string | null,
	former = false,
) {
	const day = departure
		? `Último día: ${formatExpenseDate(departure.departureOn)}.`
		: "Nadie ha indicado el último día en la casa.";
	const access = accessEndedAt
		? `El acceso terminó el ${shortDate(santiagoDay(accessEndedAt))}.`
		: departure?.returned
			? "El acceso terminó, sin fecha registrada."
			: former
				? "El acceso terminó."
				: "Sigue teniendo acceso.";
	return `${day} ${access}${departure?.returned ? " Después volvió a entrar." : ""}`;
}
export function DepartureFacts({
	accessEndedAt,
	canManage,
	departure,
	events,
	former,
	names,
}: DepartureFactsProps) {
	const own = names.subjectId === names.viewerId;
	const person = { id: names.subjectId, name: nameOf(names, names.subjectId) };
	const standing = departure && !departure.cancelledAt && !departure.returned;
	const describe = ({ action, actorId, afterOn, beforeOn }: DepartureEvent) => {
		const me = actorId === names.viewerId;
		if (action === "cancelled") return me ? "descartaste la salida" : "descartó la salida";
		if (action === "opened")
			return `${me ? "indicaste" : "indicó"} el ${formatExpenseDate(afterOn!)}`;
		return `${me ? "cambiaste" : "cambió"} el día del ${formatExpenseDate(beforeOn!)} al ${formatExpenseDate(afterOn!)}`;
	};
	const history = (
		<ul className="text-ink-muted grid gap-1 pb-2 text-sm">
			{events.map((event) => (
				<li key={event.id}>
					{shortDate(santiagoDay(event.at))} · {nameOf(names, event.actorId)} {describe(event)}
				</li>
			))}
		</ul>
	);
	return (
		<div className="grid min-w-0 gap-3">
			{former && (
				<p className="font-semibold">{departureSummary(departure, accessEndedAt, true)}</p>
			)}
			{standing && (
				<p className="text-ink-muted text-sm">
					El último día solo sirve para repartir cuentas.{" "}
					{former || accessEndedAt
						? "Lo pendiente se puede seguir revisando y pagando sin acceso a la casa."
						: "El acceso termina aparte, al salir de la casa, y lo pendiente se puede revisar y pagar después."}
				</p>
			)}
			{former && canManage && (!departure || standing) && (
				<DepartureDayForm
					modal={!!departure}
					current={departure ?? undefined}
					former
					people={[person]}
					viewerId={names.viewerId}
				/>
			)}
			{events.length > 0 &&
				(former ? (
					<section>
						<h3 className="mb-1 font-bold">Historial del día de salida</h3>
						{history}
					</section>
				) : (
					<Disclosure summary="Historial del día de salida" open>
						{history}
					</Disclosure>
				))}
			{standing && canManage && !former && !accessEndedAt && (
				<div>
					<CancelDeparture id={departure.id} own={own} version={departure.version} />
				</div>
			)}
		</div>
	);
}
