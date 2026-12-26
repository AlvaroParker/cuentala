"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { announceSessionChange } from "@/components/layout/household-tab-sync";
import { Button, ButtonLink } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { Field } from "@/components/ui/field";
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
	const [remember, setRemember] = useState(false);
	const [pending, startTransition] = useTransition();

	function submit(formData: FormData) {
		const rememberDevice = formData.get("remember") === "on";
		// React resets the form after each attempt. A failed one must not undo this choice unnoticed.
		setRemember(rememberDevice);
		setError("");
		startTransition(async () => {
			const result = await signInWithCredentials(
				String(formData.get("username") ?? ""),
				String(formData.get("password") ?? ""),
				rememberDevice,
			);
			if (result === "unavailable") {
				setError("No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.");
				return;
			}
			if (result === "rejected") {
				setError(
					"El usuario o la contraseña no son válidos. Revisa ambos datos e inténtalo nuevamente.",
				);
				return;
			}
			announceSessionChange("signed-in");
			router.replace(callbackUrl);
			router.refresh();
		});
	}

	return (
		<form action={submit} className="grid min-w-0 gap-3.5">
			<Field autoComplete="username" id="username" label="Usuario" name="username" required />
			<Field
				autoComplete="current-password"
				id="password"
				label="Contraseña"
				minLength={8}
				name="password"
				required
				type="password"
			/>
			<label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
				<input
					aria-describedby="remember-hint"
					aria-labelledby="remember-label"
					className="accent-accent mt-0.5 size-5 shrink-0"
					defaultChecked={remember}
					name="remember"
					type="checkbox"
				/>
				<span>
					<span className="font-semibold" id="remember-label">
						Recordar este dispositivo
					</span>
					<span className="text-ink-muted mt-1 block text-sm leading-5" id="remember-hint">
						Mantén la sesión por {formatCount(sessionPolicy.rememberedDays, "día", "días")} solo en
						tu equipo. Sin marcar, se cierra tras{" "}
						{formatCount(sessionPolicy.idleHours, "hora", "horas")} sin uso o al cumplir 24 horas.
					</span>
				</span>
			</label>
			{error && <FormAlert>{error}</FormAlert>}
			<Button
				arrow
				className="mt-1 w-full"
				loading={pending}
				loadingLabel="Ingresando…"
				type="submit"
			>
				Ingresar
			</Button>
			<ButtonLink variant="text" href="/recover">
				¿Olvidaste tu contraseña?
			</ButtonLink>
		</form>
	);
}
