"use client";

import { House } from "lucide-react";
import { SectionHeading } from "@/components/layout/page";
import { IconDisc, RowList } from "@/components/ui/list-row";
import { Notice } from "@/components/ui/notice";
import { Panel } from "@/components/ui/panel";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { useInvalidFieldFocus } from "@/components/ui/use-invalid-field-focus";
import { createHousehold, leaveHousehold, selectHousehold } from "@/lib/api/households";
import { canManageHousehold } from "@/lib/const/roles";
import type { HouseholdMembership } from "@/lib/types/household";

interface HouseholdChooserProps {
	currentHouseholdId: string | null;
	next: string;
	memberships: HouseholdMembership[];
}

export function HouseholdChooser({ currentHouseholdId, memberships, next }: HouseholdChooserProps) {
	const router = useRouter();
	const [name, setName] = useState("");
	const [nameError, setNameError] = useState("");
	const [error, setError] = useState("");
	const [leaving, setLeaving] = useState<HouseholdMembership | null>(null);
	const [leaveError, setLeaveError] = useState("");
	const [pending, startTransition] = useTransition();
	const createForm = useInvalidFieldFocus(pending, nameError);
	const first = !memberships.length;

	function open(householdId: string) {
		setError("");
		startTransition(async () => {
			const result = await selectHousehold(householdId);
			if (result.err) {
				setError(result.val.message);
				return;
			}
			router.push(next);
			router.refresh();
		});
	}

	function create(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setNameError("");
		setError("");
		startTransition(async () => {
			const result = await createHousehold(name);
			if (result.err) {
				setNameError(result.val.errors?.name?.[0] ?? "");
				if (!result.val.errors?.name) setError(result.val.message);
				return;
			}
			router.push("/");
			router.refresh();
		});
	}

	function confirmLeave() {
		if (!leaving) return;
		setLeaveError("");
		startTransition(async () => {
			const result = await leaveHousehold(leaving.householdId);
			if (result.err) {
				setLeaveError(result.val.message);
				return;
			}
			setLeaving(null);
			router.refresh();
		});
	}

	const leavingIsOnlyMembership = memberships.length === 1;

	return (
		<div className={first ? undefined : "grid items-start gap-8 md:grid-cols-2 md:gap-9 lg:gap-14"}>
			{memberships.length ? (
				<RowList aria-label="Casas en las que participas">
					{memberships
						.toSorted(
							(a, b) =>
								Number(b.householdId === currentHouseholdId) -
								Number(a.householdId === currentHouseholdId),
						)
						.map((membership) => {
							const current = membership.householdId === currentHouseholdId;
							return (
								<li className="flex flex-wrap items-center gap-3 py-4" key={membership.householdId}>
									<div className="flex min-w-0 flex-1 basis-40 items-center gap-3">
										<IconDisc icon={House} size={48} tone={current ? "mint" : "paper"} />
										<div className="min-w-0 leading-[1.4]">
											<p className="text-[1.0625rem] font-bold">{membership.householdName}</p>
											<p className="text-ink-muted text-sm">
												{canManageHousehold(membership.role)
													? "Administras esta casa"
													: "Participas"}
												{current && (
													<span className="text-positive font-semibold"> · Casa actual</span>
												)}
											</p>
										</div>
									</div>
									<div className="flex flex-wrap items-center gap-3">
										{!current && (
											<Button
												size="sm"
												disabled={pending}
												onClick={() => open(membership.householdId)}
											>
												Abrir
											</Button>
										)}
										<Button
											aria-label={`Salir de ${membership.householdName}`}
											className="text-danger-strong"
											disabled={pending}
											onClick={() => {
												setLeaveError("");
												setLeaving(membership);
											}}
											variant="text"
										>
											Salir
										</Button>
									</div>
								</li>
							);
						})}
				</RowList>
			) : null}
			<Panel
				role="region"
				aria-labelledby="create-household-title"
				className={
					first ? "mx-auto mt-[26px] max-w-[420px] border-0 bg-transparent p-0 md:p-0" : undefined
				}
			>
				<div className={first ? "sr-only" : "mb-3.5"}>
					<SectionHeading id="create-household-title">Crear una casa</SectionHeading>
					<p className="text-ink-muted mt-1.5">
						La administras tú y también participas en sus gastos.
					</p>
				</div>
				<form className="grid gap-3" ref={createForm} noValidate onSubmit={create}>
					<Field
						disabled={pending}
						error={nameError || undefined}
						id="household-name"
						label="Nombre de la casa"
						placeholder={first ? "Ej. Casa Ñuñoa" : "Ej. Casa de la playa"}
						maxLength={80}
						onChange={(event) => {
							setName(event.target.value);
							setNameError("");
						}}
						required
						value={name}
					/>
					<Button loading={pending} loadingLabel="Creando…" type="submit">
						Crear casa
					</Button>
				</form>
			</Panel>
			{error && (
				<p className="text-danger text-sm md:col-span-full" role="alert">
					{error}
				</p>
			)}
			<Dialog
				description={
					leaving
						? `Dejarás de tener acceso a ${leaving.householdName} y sus aplicaciones conectadas a esa casa se desconectarán. Tus gastos y pagos históricos se conservan, y desde esta página podrás seguir viendo y pagando lo que te quede pendiente. Si eres la única persona en la casa, se cerrará y nadie podrá volver a abrirla.${
								leavingIsOnlyMembership
									? " Es tu única casa: no tendrás acceso a gastos hasta crear o unirte a otra."
									: ""
							}`
						: undefined
				}
				onClose={() => {
					if (!pending) setLeaving(null);
				}}
				open={Boolean(leaving)}
				title={leaving ? `¿Salir de ${leaving.householdName}?` : "Salir de la casa"}
				size="lg"
				actions={
					<>
						<Button
							loadingLabel="Saliendo…"
							loading={pending}
							onClick={confirmLeave}
							variant="danger"
						>
							Salir de la casa
						</Button>
						<Button disabled={pending} onClick={() => setLeaving(null)} variant="secondary">
							Cancelar
						</Button>
					</>
				}
			>
				<Notice
					tone="pending"
					title="Los acuerdos entre varias personas que todavía no se aplican quedarán sin efecto."
					action={
						leaving?.householdId === currentHouseholdId ? (
							<ButtonLink variant="text" href="/departures" arrow>
								Preparar mi salida
							</ButtonLink>
						) : undefined
					}
				>
					No transfieras más dinero por ellos.
					{leaving?.householdId === currentHouseholdId
						? " Tu último día también sirve para repartir las cuentas que faltan."
						: ""}
				</Notice>
				{leaveError && (
					<Notice role="alert" tone="danger" className="mt-3">
						{leaveError}
					</Notice>
				)}
			</Dialog>
		</div>
	);
}
