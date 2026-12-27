"use client";

import { Check, Mail, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useId, useState, useTransition } from "react";
import { SectionHeading } from "@/components/layout/page";
import { focusLinkedSection } from "@/components/settings/focus-linked-section";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useHydrated } from "@/components/ui/use-hydrated";
import { useInvalidFieldFocus } from "@/components/ui/use-invalid-field-focus";
import { changeEmail, sendEmailVerification } from "@/lib/api/account-access";
import type { EmailChangeResponse } from "@/lib/types/account-email";

interface EmailSettingsProps {
	email: string | null;
	/** Whether this installation can send the verification and recovery links. */
	mailAvailable: boolean;
	verified: boolean;
}

function savedNotice({ email, verification }: EmailChangeResponse): string {
	switch (verification) {
		case "unchanged":
			return `Tu correo ${email} ya estaba guardado.`;
		case "sent":
			return `Guardamos tu correo y enviamos un enlace a ${email}. Ábrelo y pulsa «Verificar correo».`;
		case "limited":
			return "Guardamos tu correo. Alcanzaste el límite de solicitudes. Espera hasta una hora para pedir otro enlace.";
		case "mail_unavailable":
			return "Guardamos tu correo. Quedará sin verificar mientras la instalación no pueda enviar correos.";
		default:
			return "Guardamos tu correo, pero no pudimos enviar el enlace. Inténtalo de nuevo en unos minutos.";
	}
}

/** The address that receives expense notices and, once verified, can recover the account. */
export function EmailSettings({ email, mailAvailable, verified }: EmailSettingsProps) {
	const router = useRouter();
	const formId = useId();
	const [editing, setEditing] = useState(email === null);
	const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
	const [notice, setNotice] = useState("");
	const [pendingAction, setPendingAction] = useState<"change" | "send" | null>(null);
	const [pending, startTransition] = useTransition();
	const formRef = useInvalidFieldFocus(pending, errors);
	// Without a saved address the password form is visible before hydration.
	const hydrated = useHydrated();
	const disabled = !hydrated || pending;

	function clearFeedback() {
		setErrors({});
		setNotice("");
	}

	function sendLink() {
		if (!email) return;
		clearFeedback();
		setPendingAction("send");
		startTransition(async () => {
			const result = await sendEmailVerification(email);
			// Another tab may have changed or verified the address in the meantime.
			router.refresh();
			if (result.err) {
				setErrors({ form: [result.val.message] });
				return;
			}
			setNotice(
				`Enviamos un enlace a ${email}. Ábrelo y pulsa «Verificar correo» antes de 24 horas.`,
			);
		});
	}

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		clearFeedback();
		setPendingAction("change");
		startTransition(async () => {
			const result = await changeEmail({
				currentPassword: String(data.get("currentPassword") ?? ""),
				email: String(data.get("email") ?? ""),
				previousEmail: email,
			});
			if (result.err) {
				setErrors(result.val.errors ?? { form: [result.val.message] });
				// The server may have saved the change before the connection was lost.
				if (!result.val.errors) router.refresh();
				return;
			}
			setEditing(false);
			setNotice(savedNotice(result.val));
			router.refresh();
		});
	}

	let explanation: string;
	if (!mailAvailable) {
		explanation = `Esta instalación no puede enviar correos por ahora. Mientras tanto, no podrás ${verified ? "" : "verificar tu correo ni "}recuperar tu cuenta si olvidas la contraseña.`;
	} else if (email === null) {
		explanation =
			"Agrega y verifica un correo para recibir avisos de gastos y recuperar tu cuenta si olvidas la contraseña.";
	} else if (verified) {
		explanation = "Si olvidas tu contraseña, enviaremos el enlace de recuperación a este correo.";
	} else {
		explanation =
			"Hasta que verifiques este correo, no recibirás avisos de gastos ni enlaces para recuperar tu cuenta.";
	}

	return (
		<section
			aria-labelledby="email-settings-title"
			className="min-w-0 scroll-mt-4"
			id="correo"
			ref={focusLinkedSection}
			tabIndex={-1}
		>
			<SectionHeading id="email-settings-title">Correo</SectionHeading>
			<div className="my-2 mb-3 flex flex-wrap items-center justify-between gap-x-3">
				<div className="min-w-0">
					{email && <p className="font-bold">{email}</p>}
					<p
						className={
							verified
								? "text-positive text-[.9375rem] font-semibold"
								: "text-pending text-[.9375rem] font-semibold"
						}
					>
						{!email ? "Falta agregarlo" : verified ? "Verificado" : "Sin verificar"}
					</p>
				</div>
				{email && (
					<Button
						aria-controls={formId}
						aria-expanded={editing}
						disabled={pending}
						onClick={() => {
							clearFeedback();
							setEditing(!editing);
						}}
						variant="text"
					>
						{!editing && <Pencil aria-hidden size={17} />}
						{editing ? "Cancelar cambio" : "Cambiar correo"}
					</Button>
				)}
			</div>
			<p className="text-ink-muted">{explanation}</p>
			{email && !verified && mailAvailable && !editing && (
				<Button
					className="mt-3"
					size="sm"
					variant="secondary"
					disabled={pending}
					loading={pending && pendingAction === "send"}
					loadingLabel="Enviando…"
					onClick={sendLink}
				>
					<Mail aria-hidden size={18} />
					Enviar enlace de verificación
				</Button>
			)}

			<form
				className={editing ? "mt-3 grid gap-3" : "hidden"}
				id={formId}
				method="post"
				noValidate
				onSubmit={submit}
				ref={formRef}
			>
				{editing ? (
					<>
						<div className="grid items-start gap-3 sm:grid-cols-2">
							<Field
								autoCapitalize="none"
								autoComplete="email"
								disabled={disabled}
								error={errors.email?.[0]}
								hint={
									!mailAvailable
										? "El correo nuevo quedará sin verificar hasta que se pueda enviar el enlace."
										: verified
											? "Para verificar el correo nuevo, abre el enlace que te enviaremos y pulsa «Verificar correo»."
											: undefined
								}
								id="email-settings-email"
								label={email ? "Correo nuevo" : "Tu correo"}
								name="email"
								required
								type="email"
							/>
							<Field
								autoComplete="current-password"
								disabled={disabled}
								error={errors.currentPassword?.[0]}
								hint="Confirma que eres tú."
								id="email-settings-password"
								label="Tu contraseña"
								name="currentPassword"
								required
								type="password"
							/>
						</div>
						<div>
							<Button
								size="sm"
								disabled={disabled}
								type="submit"
								loading={pending}
								loadingLabel="Guardando…"
							>
								<Check aria-hidden size={18} />
								Guardar correo
							</Button>
						</div>
					</>
				) : null}
			</form>
			{notice ? (
				<p className="text-positive-strong mt-2 text-sm" role="status">
					{notice}
				</p>
			) : errors.form ? (
				<p className="text-danger mt-2 text-sm" role="alert">
					{errors.form[0]}
				</p>
			) : null}
		</section>
	);
}
