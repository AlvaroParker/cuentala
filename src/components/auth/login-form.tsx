"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { announceSessionChange } from "@/components/layout/household-tab-sync";
import { Button, ButtonLink } from "@/components/ui/button";
import { ChoiceField } from "@/components/ui/choice-field";
import { FormAlert } from "@/components/ui/form-alert";
import { Field } from "@/components/ui/field";
import { useInvalidFieldFocus } from "@/components/ui/use-invalid-field-focus";
import { signInWithCredentials } from "@/lib/api/credential-sign-in";
import type { SessionPolicy } from "@/lib/auth/session-policy";
import { formatCount } from "@/lib/util/format";

interface LoginFormProps {
	callbackUrl: string;
	sessionPolicy: SessionPolicy;
}

export function LoginForm({ callbackUrl, sessionPolicy }: LoginFormProps) {
	const router = useRouter();
	const [error, setError] = useState("");
	const [missing, setMissing] = useState<{ username?: string; password?: string }>();
	const [rejected, setRejected] = useState(false);
	const [pending, startTransition] = useTransition();
	const form = useInvalidFieldFocus(pending, missing ?? rejected);

	function submit(formData: FormData) {
		const username = String(formData.get("username") ?? "");
		const password = String(formData.get("password") ?? "");
		setError("");
		setRejected(false);
		if (!username.trim() || !password) {
			setMissing({
				username: username.trim() ? undefined : "Escribe tu usuario",
				password: password ? undefined : "Escribe tu contraseña",
			});
			return;
		}
		setMissing(undefined);
		startTransition(async () => {
			const result = await signInWithCredentials(
				username,
				password,
				formData.get("remember") === "on",
			);
			if (result === "unavailable") {
				setError("No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.");
				return;
			}
			if (result === "rejected") {
				setRejected(true);
				setError(
					"El usuario o la contraseña no son válidos. Revisa ambos datos e inténtalo nuevamente.",
				);
				return;
			}
			announceSessionChange("signed-in");
			// Browsers carry a deep link’s fragment onto the login redirect. It never reaches middleware.
			const fragment =
				/^\/settings(?:\/|\?|$)/.test(callbackUrl) && !callbackUrl.includes("#")
					? window.location.hash
					: "";
			router.replace(callbackUrl + fragment);
			router.refresh();
		});
	}

	return (
		<form
			className="grid min-w-0 gap-3.5"
			// React replays an action sent before the page was ready. Afterwards the handler
			// takes over, because an action would clear the fields on every attempt.
			action={submit}
			noValidate
			onSubmit={(event) => {
				event.preventDefault();
				submit(new FormData(event.currentTarget));
			}}
			ref={form}
		>
			<Field
				autoComplete="username"
				error={missing?.username}
				id="username"
				label="Usuario"
				name="username"
				required
			/>
			<Field
				aria-invalid={rejected}
				autoComplete="current-password"
				error={missing?.password}
				id="password"
				label="Contraseña"
				name="password"
				required
				type="password"
			/>
			<ChoiceField
				id="remember"
				name="remember"
				label="Recordar este dispositivo"
				className="py-0"
				hint={
					<>
						Mantén la sesión por {formatCount(sessionPolicy.rememberedDays, "día", "días")} solo en
						tu equipo. Sin marcar, se cierra tras{" "}
						{formatCount(sessionPolicy.idleHours, "hora", "horas")} sin uso o al cumplir 24 horas.
					</>
				}
			/>
			<Button
				arrow
				className="mt-1 w-full"
				loading={pending}
				loadingLabel="Ingresando…"
				type="submit"
			>
				Ingresar
			</Button>
			{error && <FormAlert>{error}</FormAlert>}
			<ButtonLink variant="text" href="/recover">
				¿Olvidaste tu contraseña?
			</ButtonLink>
		</form>
	);
}
