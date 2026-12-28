"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState, useTransition } from "react";
import { AuthCard, AuthFooter, authLinkClassName, AuthText } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { useInvalidFieldFocus } from "@/components/ui/use-invalid-field-focus";
import { requestPasswordRecovery } from "@/lib/api/account-access";

export function PasswordRecoveryForm({ back }: { back: { href: string; label: string } }) {
	const [step, setStep] = useState<"form" | "requested" | "retry">("form");
	const [previousIdentifier, setPreviousIdentifier] = useState("");
	const [fieldError, setFieldError] = useState("");
	const [error, setError] = useState("");
	const [pending, startTransition] = useTransition();
	const formRef = useInvalidFieldFocus(pending, fieldError);

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const identifier = String(new FormData(event.currentTarget).get("identifier") ?? "");
		setError("");
		setFieldError("");
		startTransition(async () => {
			const result = await requestPasswordRecovery(identifier);
			if (result.ok) {
				setPreviousIdentifier(identifier);
				setStep("requested");
				return;
			}
			const invalid = result.val.errors?.identifier?.[0];
			if (invalid) setFieldError(invalid);
			else setError(result.val.message);
		});
	}

	const footer = (
		<AuthFooter>
			<Link className={authLinkClassName} href={back.href}>
				<ArrowLeft aria-hidden size={18} />
				{back.label}
			</Link>
		</AuthFooter>
	);
	if (step === "requested") {
		return (
			<AuthCard focusTitle key="requested" title="Revisa tu correo">
				<AuthText>
					Si esa cuenta existe y tiene un correo verificado, recibirás un enlace para elegir otra
					contraseña. Vence en 30 minutos.
				</AuthText>
				<h2 className="text-[1.0625rem] font-bold">Si no llega en unos minutos</h2>
				<ul className="text-ink-muted mt-2 grid list-disc gap-2 pl-5 text-sm leading-6">
					<li>Busca en la carpeta de spam y confirma que escribiste bien tus datos.</li>
					<li>
						Si nunca verificaste tu correo, no podemos enviarte el enlace. Si tienes la sesión
						abierta en otro dispositivo, verifícalo ahí en Ajustes y vuelve a pedirlo.
					</li>
					<li>
						Si no tienes otra sesión abierta, pide ayuda a quien mantiene la aplicación. Quien te
						invitó puede ayudarte a contactar a esa persona.
					</li>
				</ul>
				<Button className="mt-[22px] w-full" onClick={() => setStep("retry")} variant="secondary">
					Intentar de nuevo
				</Button>
				{footer}
			</AuthCard>
		);
	}

	return (
		<AuthCard focusTitle={step === "retry"} key="form" title="Recupera tu cuenta">
			<AuthText>
				Escribe tu usuario o tu correo. Te enviaremos un enlace si verificaste ese correo antes.
			</AuthText>
			<form className="grid gap-3" method="post" noValidate onSubmit={submit} ref={formRef}>
				<Field
					autoCapitalize="none"
					autoComplete="username"
					defaultValue={previousIdentifier}
					disabled={pending}
					error={fieldError || undefined}
					id="identifier"
					label="Usuario o correo"
					maxLength={254}
					name="identifier"
					required
					spellCheck={false}
				/>
				{error ? <FormAlert>{error}</FormAlert> : null}
				<Button arrow className="w-full" loading={pending} loadingLabel="Enviando…" type="submit">
					Enviar enlace
				</Button>
			</form>
			{footer}
		</AuthCard>
	);
}
