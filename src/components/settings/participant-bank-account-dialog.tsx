"use client";

import { Check, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { useInvalidFieldFocus } from "@/components/ui/use-invalid-field-focus";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, SelectField } from "@/components/ui/field";
import { removeParticipantBankAccount, saveParticipantBankAccount } from "@/lib/api/bank-accounts";
import { BANK_ACCOUNT_TYPES, type ParticipantBankAccount } from "@/lib/types/bank-account";
import type { ManagedUser } from "@/lib/types/user";

interface ParticipantBankAccountDialogProps {
	onClose: () => void;
	onRemoved: () => void;
	onSaved: (bankAccount: ParticipantBankAccount) => void;
	user: ManagedUser;
}

export function ParticipantBankAccountDialog({
	onClose,
	onRemoved,
	onSaved,
	user,
}: ParticipantBankAccountDialogProps) {
	const [confirmingRemoval, setConfirmingRemoval] = useState(false);
	const [error, setError] = useState("");
	const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});
	const [pending, startTransition] = useTransition();
	const account = user.bankAccount;
	const form = useInvalidFieldFocus(pending, fieldErrors);

	function close() {
		if (pending) return;
		setConfirmingRemoval(false);
		setError("");
		setFieldErrors({});
		onClose();
	}

	function submit(formData: FormData) {
		if (!user.participantId) return;
		setError("");
		setFieldErrors({});
		startTransition(async () => {
			const result = await saveParticipantBankAccount(user.participantId!, {
				accountNumber: String(formData.get("accountNumber") ?? ""),
				accountType: String(
					formData.get("accountType") ?? "",
				) as ParticipantBankAccount["accountType"],
				bankName: String(formData.get("bankName") ?? ""),
				rut: String(formData.get("rut") ?? ""),
			});
			if (result.err) {
				setError(result.val.message);
				setFieldErrors(result.val.errors ?? {});
				return;
			}
			onSaved(result.val.bankAccount);
		});
	}

	function remove() {
		if (!user.participantId) return;
		setError("");
		startTransition(async () => {
			const result = await removeParticipantBankAccount(user.participantId!);
			if (result.err) {
				setError(result.val.message);
				return;
			}
			onRemoved();
		});
	}

	return (
		<Dialog
			description={
				confirmingRemoval
					? `Los pagos a ${user.displayName} dejarán de ofrecer la copia rápida hasta que agregues nuevos datos.`
					: `La casa podrá copiarlos al registrar un pago a ${user.displayName}.`
			}
			size="lg"
			onClose={close}
			open
			title={
				confirmingRemoval ? "Eliminar datos bancarios" : `Datos bancarios de ${user.displayName}`
			}
			actions={
				confirmingRemoval ? (
					<>
						<Button loading={pending} loadingLabel="Eliminando…" variant="danger" onClick={remove}>
							<Trash2 aria-hidden size={18} />
							Eliminar datos bancarios
						</Button>
						<Button
							variant="secondary"
							disabled={pending}
							onClick={() => {
								setError("");
								setConfirmingRemoval(false);
							}}
						>
							Volver
						</Button>
					</>
				) : (
					<>
						<Button
							form="bank-form"
							type="submit"
							aria-label="Guardar datos bancarios"
							loading={pending}
							loadingLabel="Guardando…"
						>
							<Check size={18} aria-hidden />
							Guardar
						</Button>
						{account && (
							<Button
								aria-label="Eliminar datos bancarios"
								disabled={pending}
								className="text-danger-strong md:mr-auto"
								variant="text"
								onClick={() => {
									setError("");
									setConfirmingRemoval(true);
								}}
							>
								Eliminar datos
							</Button>
						)}
					</>
				)
			}
		>
			{confirmingRemoval ? (
				<div>
					<p className="font-bold">{account?.bankName}</p>
					<p>
						{account?.accountType} · {account?.accountNumber}
					</p>
				</div>
			) : (
				<form
					id="bank-form"
					ref={form}
					onSubmit={(event) => {
						event.preventDefault();
						submit(new FormData(event.currentTarget));
					}}
					className="grid min-w-0 gap-3"
				>
					<Field
						autoCapitalize="characters"
						autoComplete="off"
						defaultValue={account?.rut ?? ""}
						error={fieldErrors.rut?.[0]}
						hint="Se validará el dígito verificador."
						id="bank-rut"
						label="RUT"
						maxLength={16}
						name="rut"
						placeholder="12.345.678-5"
						required
					/>
					<Field
						autoComplete="organization"
						defaultValue={account?.bankName ?? ""}
						error={fieldErrors.bankName?.[0]}
						id="bank-name"
						label="Banco"
						maxLength={80}
						name="bankName"
						required
					/>
					<div className="grid grid-cols-[repeat(auto-fit,minmax(min(9.5rem,100%),1fr))] gap-3">
						<SelectField
							defaultValue={account?.accountType ?? BANK_ACCOUNT_TYPES[0]}
							error={fieldErrors.accountType?.[0]}
							id="bank-account-type"
							label="Tipo de cuenta"
							name="accountType"
							required
						>
							{BANK_ACCOUNT_TYPES.map((type) => (
								<option key={type} value={type}>
									{type}
								</option>
							))}
						</SelectField>
						<Field
							autoComplete="off"
							defaultValue={account?.accountNumber ?? ""}
							error={fieldErrors.accountNumber?.[0]}
							hint="Se conserva como texto, incluidos los ceros iniciales."
							id="bank-account-number"
							label="Número de cuenta"
							maxLength={64}
							name="accountNumber"
							required
						/>
					</div>
				</form>
			)}
			{error && (
				<p className="text-danger mt-3 text-sm" role="alert">
					{error}
				</p>
			)}
		</Dialog>
	);
}
