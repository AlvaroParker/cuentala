"use client";

import { Check, House } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { IconDisc, ListRow } from "@/components/ui/list-row";
import { useInvalidFieldFocus } from "@/components/ui/use-invalid-field-focus";
import { Field } from "@/components/ui/field";
import { renameHousehold } from "@/lib/api/households";

interface HouseholdSettingsProps {
	initialName: string;
}

export function HouseholdSettings({ initialName }: HouseholdSettingsProps) {
	const router = useRouter();
	const [name, setName] = useState(initialName);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [pending, startTransition] = useTransition();

	const [open, setOpen] = useState(false);
	const formRef = useInvalidFieldFocus(pending, error);
	function close() {
		if (!pending) setOpen(false);
	}
	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError("");
		setNotice("");
		startTransition(async () => {
			const result = await renameHousehold(name);
			if (result.err) {
				setError(result.val.errors?.name?.[0] ?? result.val.message);
				return;
			}
			setName(result.val.household.name);
			setOpen(false);
			setNotice("El nombre de la casa fue actualizado.");
			router.refresh();
		});
	}

	return (
		<>
			<ListRow
				chevron
				leading={<IconDisc icon={House} tone="blush" />}
				title={<span id="household-settings-title">Nombre de la casa</span>}
				description={initialName}
				onClick={() => {
					setName(initialName);
					setNotice("");
					setError("");
					setOpen(true);
				}}
				actions={
					notice && (
						<p className="text-positive text-sm" role="status">
							{notice}
						</p>
					)
				}
			/>
			<Dialog
				open={open}
				onClose={close}
				title="Nombre de la casa"
				description="Así verán la casa sus integrantes y las aplicaciones conectadas."
				actions={
					<>
						<Button
							type="submit"
							form="rename-household"
							loading={pending}
							loadingLabel="Guardando…"
						>
							<Check aria-hidden size={18} />
							Guardar nombre
						</Button>
						<Button variant="secondary" disabled={pending} onClick={close}>
							Cancelar
						</Button>
					</>
				}
			>
				<form id="rename-household" noValidate onSubmit={submit} ref={formRef}>
					<Field
						data-dialog-initial-focus
						disabled={pending}
						error={error || undefined}
						id="household-name"
						label="Nombre de la casa"
						maxLength={80}
						onChange={(event) => {
							setName(event.target.value);
							setError("");
						}}
						required
						value={name}
					/>
				</form>
			</Dialog>
		</>
	);
}
