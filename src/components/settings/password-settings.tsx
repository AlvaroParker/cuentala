"use client";

import { Check } from "lucide-react";
import { SectionHeading } from "@/components/layout/page";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { focusLinkedSection } from "@/components/settings/focus-linked-section";
import { Field } from "@/components/ui/field";
import { useHydrated } from "@/components/ui/use-hydrated";
import { useInvalidFieldFocus } from "@/components/ui/use-invalid-field-focus";
import { apiRequest } from "@/lib/api/client";
import { signInWithCredentials } from "@/lib/api/credential-sign-in";

interface PasswordSettingsProps {
	/** Whether this device stays remembered after the change signs it in again. */
	remembered: boolean;
	username: string;
}

function focusNotice(notice: HTMLDivElement | null) {
	notice?.focus();
}

export function PasswordSettings({ remembered, username }: PasswordSettingsProps) {
	const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
	const [notice, setNotice] = useState("");
	const [signInRequired, setSignInRequired] = useState<"changed" | "uncertain" | null>(null);
	const [pending, startTransition] = useTransition();
	const hydrated = useHydrated();
	const formRef = useInvalidFieldFocus(pending, errors);
	const router = useRouter();

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = event.currentTarget;
		const data = new FormData(form);
		setErrors({});
		setNotice("");
		startTransition(async () => {
			const result = await apiRequest<null>("/api/profile/password", {
				body: JSON.stringify(Object.fromEntries(data)),
				method: "PUT",
			});
			if (result.err) {
				if (result.val.code === "NETWORK_ERROR") {
					setSignInRequired("uncertain");
					return;
				}
				setErrors(result.val.errors ?? { form: [result.val.message] });
				return;
			}
			// The change ends every earlier session, this one included, so sign this tab back in.
			const renewed = await signInWithCredentials(
				username,
				String(data.get("newPassword")),
				remembered,
			);
			if (renewed !== "signed_in") {
				setSignInRequired("changed");
				return;
			}
			form.reset();
			setNotice(
				"Tu contraseña fue actualizada. Cerramos las otras sesiones, desconectamos tus aplicaciones y anulamos tus invitaciones pendientes.",
			);
			router.refresh();
		});
	}

	if (signInRequired) {
		return (
			<div
				className="mt-8 text-sm leading-6 outline-none"
				ref={focusNotice}
				role={signInRequired === "uncertain" ? "alert" : "status"}
				tabIndex={-1}
			>
				{signInRequired === "uncertain"
					? "Se interrumpió la conexión. Es posible que tu contraseña haya cambiado. Si te pedimos ingresar, usa la nueva. Si sigues en Ajustes, vuelve a hacer el cambio."
					: "Tu contraseña fue actualizada. Ingresa con la nueva para continuar."}
				{signInRequired === "uncertain" ? (
					<Button
						className="mt-4 block"
						onClick={() => {
							// Check the session on a fresh request even if the URL already has this fragment.
							window.location.hash = "contrasena";
							window.location.reload();
						}}
					>
						Comprobar sesión
					</Button>
				) : (
					<a
						className="text-accent-strong ml-2 inline-flex min-h-11 items-center font-semibold underline"
						href="/login"
					>
						Ingresar
					</a>
				)}
			</div>
		);
	}

	return (
		<section
			aria-labelledby="password-settings-title"
			className="min-w-0 scroll-mt-4"
			id="contrasena"
			ref={focusLinkedSection}
			tabIndex={-1}
		>
			<SectionHeading id="password-settings-title">Contraseña</SectionHeading>
			<p className="text-ink-muted mt-1">
				Al cambiar la contraseña, cerraremos tus otras sesiones, desconectaremos tus aplicaciones y
				anularemos las invitaciones que enviaste y aún no se han usado.
			</p>
			<form className="mt-3.5 grid gap-3" method="post" noValidate onSubmit={submit} ref={formRef}>
				<Field
					autoComplete="current-password"
					disabled={!hydrated || pending}
					error={errors.currentPassword?.[0]}
					id="current-password"
					label="Contraseña actual"
					name="currentPassword"
					required
					type="password"
				/>
				<div className="grid grid-cols-[repeat(auto-fit,minmax(min(9.5rem,100%),1fr))] gap-3">
					<Field
						autoComplete="new-password"
						disabled={!hydrated || pending}
						error={errors.newPassword?.[0]}
						hint="Mínimo 12 caracteres."
						id="new-password"
						label="Contraseña nueva"
						minLength={12}
						name="newPassword"
						required
						type="password"
					/>
					<Field
						autoComplete="new-password"
						disabled={!hydrated || pending}
						error={errors.newPasswordConfirmation?.[0]}
						id="new-password-confirmation"
						label="Repite la nueva"
						name="newPasswordConfirmation"
						required
						type="password"
					/>
				</div>
				<div className="flex flex-wrap items-center gap-x-5 gap-y-3">
					<Button
						type="submit"
						disabled={!hydrated}
						size="sm"
						loading={pending}
						loadingLabel="Guardando…"
					>
						<Check aria-hidden size={18} />
						Cambiar contraseña
					</Button>
					<ButtonLink href="/recover" variant="text">
						Olvidé mi contraseña
					</ButtonLink>
				</div>
				<div className="empty:hidden">
					{notice ? (
						<p className="text-positive-strong text-sm" role="status">
							{notice}
						</p>
					) : errors.form ? (
						<p className="text-danger text-sm" role="alert">
							{errors.form[0]}
						</p>
					) : null}
				</div>
			</form>
		</section>
	);
}
