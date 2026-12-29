"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { announceSessionChange } from "@/components/layout/household-tab-sync";
import { Button } from "@cuentala/ui/button";
import { useLegalTexts } from "@/components/auth/legal-links";
import { ChoiceField } from "@/components/ui/choice-field";
import { Field } from "@/components/ui/field";
import { signInWithCredentials } from "@/lib/api/credential-sign-in";
import { registerHousehold, registerWithInvitation } from "@/lib/api/households";
import { bootstrapInstallation } from "@/lib/api/users";
import type { ApiError } from "@/lib/types/api";
import type { NewHouseholdInput } from "@/lib/types/user";
import { withCallback } from "@/lib/util/request";

type AccountCreationProps =
	| { kind: "setup" }
	| { kind: "create"; allowWithoutInvitation: boolean; callbackUrl: string; token?: string }
	| { kind: "join"; token: string };

function createAccount(
	target: AccountCreationProps,
	{ householdName, ...account }: NewHouseholdInput,
) {
	if (target.kind === "join") return registerWithInvitation({ ...account, token: target.token });
	return target.kind === "setup"
		? bootstrapInstallation({ ...account, householdName })
		: registerHousehold({ ...account, householdName, token: target.token });
}

/** Each entry point authorizes account creation separately. Their sign-in and recovery UI is shared. */
export function AccountCreationForm(target: AccountCreationProps) {
	const joining = target.kind === "join";
	const legalTexts = useLegalTexts();
	// Whoever sets up an installation is the one who publishes its texts.
	const legal = target.kind === "setup" ? null : legalTexts;
	const destination = target.kind === "create" ? target.callbackUrl : "/";
	const router = useRouter();
	const formRef = useRef<HTMLFormElement>(null);
	const messageRef = useRef<HTMLDivElement>(null);
	const [formError, setFormError] = useState<ApiError>();
	const [created, setCreated] = useState(false);
	const fieldErrors = formError?.errors ?? {};
	const expired = formError?.code === "INVITATION_INVALID";
	const closed = expired || formError?.code === "SETUP_COMPLETED";
	const [pending, startTransition] = useTransition();

	// The first rejected field may be off screen on a phone, far above the submit button.
	useEffect(() => {
		if (!formError && !created) return;
		const field = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
		(field ?? messageRef.current)?.focus();
	}, [created, formError]);

	// onSubmit, not a form action: React resets action forms, which would erase a rejected entry.
	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const formData = new FormData(event.currentTarget);
		setFormError(undefined);
		const username = String(formData.get("username") ?? "").trim();
		const password = String(formData.get("password") ?? "");
		startTransition(async () => {
			const result = await createAccount(target, {
				acceptedTerms: formData.has("terms") ? legal?.legalVersion : undefined,
				displayName: String(formData.get("displayName") ?? ""),
				email: String(formData.get("email") ?? ""),
				householdName: String(formData.get("householdName") ?? ""),
				password,
				passwordConfirmation: String(formData.get("passwordConfirmation") ?? ""),
				username,
			});
			if (result.err) {
				setFormError(result.val);
				return;
			}
			// The account is committed even if the automatic sign-in response is lost.
			if ((await signInWithCredentials(username, password)) !== "signed_in") {
				setCreated(true);
				return;
			}
			announceSessionChange("signed-in");
			router.replace(destination);
			router.refresh();
		});
	}

	if (created) {
		return (
			<div
				className="text-ink grid gap-3 rounded-xl text-sm"
				ref={messageRef}
				role="status"
				tabIndex={-1}
			>
				<p>
					{joining
						? "Tu cuenta ya está creada y te uniste a la casa."
						: "Tu casa y tu cuenta ya están creadas."}{" "}
					Ingresa con el usuario y la contraseña que elegiste.
				</p>
				<Link
					className="text-accent-strong inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
					href={withCallback("/login", destination)}
				>
					Ingresar
				</Link>
			</div>
		);
	}

	return (
		<form className="grid gap-3" method="post" onSubmit={submit} ref={formRef}>
			{!joining ? (
				<Field
					autoComplete="off"
					error={fieldErrors.householdName?.[0]}
					hint="Por ejemplo, el nombre de la calle o del departamento."
					id="householdName"
					label="Nombre de la casa"
					maxLength={80}
					name="householdName"
					required
				/>
			) : null}
			<Field
				autoComplete="name"
				error={fieldErrors.displayName?.[0]}
				hint="Así te verán las demás personas de la casa."
				id="displayName"
				label="Tu nombre"
				maxLength={80}
				name="displayName"
				required
			/>
			<Field
				autoCapitalize="none"
				autoComplete="username"
				error={fieldErrors.username?.[0]}
				hint="De 3 a 32 caracteres. Usa letras sin tildes ni ñ, números, puntos, guiones o guiones bajos."
				id="username"
				label="Usuario"
				name="username"
				pattern={String.raw`[a-zA-Z0-9._\-]{3,32}`}
				title="Usa de 3 a 32 letras sin tildes ni ñ, números, puntos, guiones o guiones bajos."
				required
			/>
			<Field
				autoCapitalize="none"
				autoComplete="email"
				error={fieldErrors.email?.[0]}
				hint="Si la recuperación por correo está disponible, verifica tu dirección en Ajustes."
				id="email"
				label="Correo"
				name="email"
				required
				type="email"
			/>
			<Field
				autoComplete="new-password"
				error={fieldErrors.password?.[0]}
				hint="Mínimo 12 caracteres."
				id="password"
				label="Contraseña"
				minLength={12}
				name="password"
				required
				type="password"
			/>
			<Field
				autoComplete="new-password"
				error={fieldErrors.passwordConfirmation?.[0]}
				id="passwordConfirmation"
				label="Repetir contraseña"
				minLength={12}
				name="passwordConfirmation"
				required
				type="password"
			/>
			{legal && (
				<ChoiceField
					aria-invalid={fieldErrors.acceptedTerms ? true : undefined}
					hint={
						<>
							Léelos antes de aceptar:{" "}
							<a className="text-ink underline" href={legal.terms} rel="noopener" target="_blank">
								términos de uso
							</a>{" "}
							y{" "}
							<a className="text-ink underline" href={legal.privacy} rel="noopener" target="_blank">
								política de privacidad
							</a>
							. Se abren en otra pestaña.
						</>
					}
					id="terms"
					label="Acepto los términos de uso y que Cuentala trate mis datos según su política de privacidad."
					name="terms"
					required
				/>
			)}
			<Button
				arrow
				className="w-full"
				disabled={closed}
				loading={pending}
				loadingLabel={joining ? "Creando cuenta…" : "Creando la casa…"}
				type="submit"
			>
				{joining ? "Crear cuenta y unirme" : "Crear la casa"}
			</Button>
			{/* Below the button, so it never moves the button away from the pointer. */}
			{formError ? (
				<div
					className="bg-blush text-danger-strong rounded-2xl px-4 py-3 text-[.9375rem]"
					ref={messageRef}
					role="alert"
					tabIndex={-1}
				>
					{formError.message}
					{closed ? (
						<div className="text-accent-strong mt-1 flex flex-wrap gap-x-4 font-semibold underline underline-offset-4">
							<Link className="inline-flex min-h-11 items-center" href="/login">
								Ingresar
							</Link>
							{target.kind === "create" && target.allowWithoutInvitation ? (
								<Link className="inline-flex min-h-11 items-center" href="/register">
									Crear una casa sin invitación
								</Link>
							) : null}
						</div>
					) : null}
				</div>
			) : null}
		</form>
	);
}
