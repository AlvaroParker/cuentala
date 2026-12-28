"use client";

import { Trash2 } from "lucide-react";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { type FormEvent, useId, useState, useTransition } from "react";
import { Button, ButtonLink } from "@cuentala/ui/button";
import { SectionHeading } from "@cuentala/ui/page";
import { announceSessionChange } from "@/components/layout/household-tab-sync";
import { focusLinkedSection } from "@/components/settings/focus-linked-section";
import { Field } from "@/components/ui/field";
import { useHydrated } from "@/components/ui/use-hydrated";
import { useInvalidFieldFocus } from "@/components/ui/use-invalid-field-focus";
import { deleteAccount } from "@/lib/api/account-access";
import type { HouseholdDeletionEffect } from "@/lib/db/account-deletion";

/** `households` is null when the consequences for each one could not be read, so none can be agreed to. */
export function AccountDeletion({ households }: { households: HouseholdDeletionEffect[] | null }) {
	const formId = useId();
	const [confirming, setConfirming] = useState(false);
	const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
	const [pending, startTransition] = useTransition();
	const hydrated = useHydrated();
	const formRef = useInvalidFieldFocus(pending, errors);
	const router = useRouter();

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!households) return;
		const password = String(new FormData(event.currentTarget).get("currentPassword") ?? "");
		setErrors({});
		startTransition(async () => {
			const result = await deleteAccount(
				password,
				households.filter(({ erased }) => erased).map(({ id }) => id),
			);
			if (result.err) {
				const { code, errors, message } = result.val;
				if (code === "DELETION_CHANGED") router.refresh();
				setErrors(
					errors ?? {
						form: [
							code === "NETWORK_ERROR"
								? "Se interrumpió la conexión y no sabemos si tu cuenta se eliminó. Recarga la página para comprobarlo."
								: message,
						],
					},
				);
				return;
			}
			await signOut({ redirectTo: "/login?cuenta=eliminada" });
			announceSessionChange("signed-out");
		});
	}

	return (
		<section
			aria-labelledby="account-deletion-title"
			className="min-w-0 scroll-mt-4"
			id="eliminar-cuenta"
			ref={focusLinkedSection}
			tabIndex={-1}
		>
			<SectionHeading id="account-deletion-title">Eliminar tu cuenta</SectionHeading>
			<div className="text-ink-muted mt-1 grid gap-2">
				<p>
					Borraremos tu perfil, tu correo, tus datos bancarios, tus borradores privados y tus
					presupuestos personales. También cerraremos tus sesiones y desconectaremos tus
					aplicaciones. No se puede deshacer.
				</p>
				{households?.map(({ erased, id, name }) =>
					erased ? (
						<p key={id}>
							La casa <strong className="text-ink">{name}</strong> se eliminará completa, con sus
							gastos, pagos y archivos, porque nadie más tiene una cuenta en ella.
						</p>
					) : (
						<p key={id}>
							En la casa <strong className="text-ink">{name}</strong> se mantienen los gastos, los
							pagos y sus comprobantes, porque también son de las demás personas. Tu nombre se
							reemplazará por «Cuenta eliminada», salvo en los estados finales y los textos ya
							guardados. Los acuerdos que firmaste no se podrán deshacer.
						</p>
					),
				)}
				{households === null && (
					<p>
						No pudimos revisar qué pasaría con tus casas. Recarga la página para eliminar tu cuenta.
					</p>
				)}
				<p>Eliminar tu cuenta no paga lo que debes ni cobra lo que te deben.</p>
			</div>
			<div className="mt-2 flex flex-wrap items-center gap-x-5">
				<ButtonLink arrow href="/settings/data" variant="text">
					Descargar una copia antes
				</ButtonLink>
				<Button
					aria-controls={formId}
					aria-expanded={confirming}
					className="text-danger"
					disabled={!households || pending}
					onClick={() => {
						setErrors({});
						setConfirming(!confirming);
					}}
					variant="text"
				>
					{confirming ? "Cancelar" : "Eliminar mi cuenta"}
				</Button>
			</div>
			<form
				className={confirming ? "mt-3 grid max-w-sm gap-3" : "hidden"}
				id={formId}
				method="post"
				noValidate
				onSubmit={submit}
				ref={formRef}
			>
				{confirming && (
					<>
						<Field
							autoComplete="current-password"
							disabled={!hydrated || pending}
							error={errors.currentPassword?.[0]}
							hint="Confirma que eres tú."
							id="account-deletion-password"
							label="Tu contraseña"
							name="currentPassword"
							required
							type="password"
						/>
						<div>
							<Button
								disabled={!hydrated || pending}
								loading={pending}
								loadingLabel="Eliminando…"
								size="sm"
								type="submit"
								variant="danger"
							>
								<Trash2 aria-hidden size={18} />
								Eliminar para siempre
							</Button>
						</div>
					</>
				)}
			</form>
			{errors.form && (
				<p className="text-danger mt-2 text-sm" role="alert">
					{errors.form[0]}
				</p>
			)}
		</section>
	);
}
