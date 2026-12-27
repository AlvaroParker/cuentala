"use client";

import { Calendar } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { ErrorMessage } from "@/components/departures/parts";
import { useRequest } from "@/components/departures/use-request";
import { useInvalidFieldFocus } from "@/components/ui/use-invalid-field-focus";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { setDeparture } from "@/lib/api/departures";

interface DepartureDayFormProps {
	modal?: boolean;
	current?: { id: string; departureOn: string; version: number };
	former?: boolean;
	/** Opens the departure once its day is stated. */
	opensDeparture?: boolean;
	people: { id: string; name: string }[];
	viewerId: string;
}

/** States the last day in the household. It is a fact for the accounts: it never ends access. */
export function DepartureDayForm({
	modal,
	current,
	former = false,
	opensDeparture = false,
	people,
	viewerId,
}: DepartureDayFormProps) {
	const router = useRouter();
	const { clear, error, pending, run } = useRequest();
	const [participantId, setParticipantId] = useState(people[0].id);
	const [missing, setMissing] = useState(false);
	const [open, setOpen] = useState(false);
	const own = participantId === viewerId;
	const fieldError = missing ? "Elige el día." : error?.errors?.departureOn?.[0];

	const formRef = useInvalidFieldFocus(pending, fieldError);
	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const day = String(new FormData(event.currentTarget).get("departureOn"));
		setMissing(!day);
		if (!day) return;
		run(
			() =>
				setDeparture(
					{ former, participantId },
					{ departureId: current?.id, departureOn: day, version: current?.version ?? null },
				),
			({ departure }) => {
				setOpen(false);
				if (opensDeparture) router.push(`/departures/${encodeURIComponent(departure.id)}`);
			},
		);
	}

	const fields = (
		<form id="day-form" ref={formRef} className="grid gap-3.5" noValidate onSubmit={submit}>
			<div className="grid gap-3">
				{people.length > 1 ? (
					<SelectField
						disabled={pending}
						id="departure-person"
						label="¿Quién sale?"
						onChange={(event) => setParticipantId(event.target.value)}
						value={participantId}
					>
						{people.map(({ id, name }) => (
							<option key={id} value={id}>
								{id === viewerId ? `${name} (tú)` : name}
							</option>
						))}
					</SelectField>
				) : null}
				{/* Uncontrolled, so a day chosen before the page finishes loading is not lost. */}
				<Field
					key={current ? `${current.id}:${current.version}` : "new"}
					defaultValue={current?.departureOn}
					disabled={pending}
					error={fieldError}
					hint="Ese día también cuenta."
					id="departure-day"
					label={own ? "Tu último día en la casa" : "Su último día en la casa"}
					name="departureOn"
					onChange={() => {
						setMissing(false);
						clear();
					}}
					required
					type="date"
				/>
			</div>
			{error && !error.errors ? <ErrorMessage>{error.message}</ErrorMessage> : null}
			{!modal && (
				<Button className="w-full" type="submit" loading={pending} loadingLabel="Guardando…">
					{current ? "Cambiar el día" : "Guardar el día"}
				</Button>
			)}
		</form>
	);
	if (!modal) return fields;
	function close() {
		if (!pending) setOpen(false);
	}
	return (
		<>
			<Button
				size="sm"
				variant="secondary"
				onClick={() => {
					clear();
					setMissing(false);
					setOpen(true);
				}}
			>
				<Calendar size={17} aria-hidden />
				Cambiar el día
			</Button>
			<Dialog
				open={open}
				onClose={close}
				title="Cambiar el día"
				description="Las cuentas que aún no se acuerdan usarán el nuevo día y habrá que proponerlas de nuevo. Lo ya acordado no cambia."
				actions={
					<>
						<Button form="day-form" type="submit" loading={pending} loadingLabel="Guardando…">
							Cambiar el día
						</Button>
						<Button variant="secondary" disabled={pending} onClick={close}>
							Cancelar
						</Button>
					</>
				}
			>
				{fields}
			</Dialog>
		</>
	);
}
