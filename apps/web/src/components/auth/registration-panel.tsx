import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { auth } from "@/auth";
import { AccountCreationForm } from "@/components/auth/account-creation-form";
import { ButtonLink, buttonClassName } from "@cuentala/ui/button";
import { AuthCard, AuthText, AuthFooter, SessionUnavailable } from "@/components/auth/auth-card";
import { registrationAccess } from "@/lib/const/registration";
import { getRegistrationMode } from "@/lib/db/bindings";
import { findUsableCreationInvitation } from "@/lib/db/household-registration";
import { hasAnyAccount } from "@/lib/db/users";
import { InvitationTokenSchema } from "@/lib/types/household";
import { withCallback } from "@/lib/util/request";

const PRIMARY_LINK_CLASS = buttonClassName();
const SECONDARY_LINK_CLASS = buttonClassName({ variant: "secondary" });

/**
 * Signing in leads to "Tus casas", where an existing account creates another household, unless the
 * visitor was on the way somewhere else, such as connecting an application.
 */
const loginHref = (callbackUrl: string) =>
	withCallback("/login", callbackUrl === "/" ? "/households" : callbackUrl);

function Panel({
	children,
	description,
	title,
}: {
	children: ReactNode;
	description: ReactNode;
	title: string;
}) {
	return (
		<AuthCard title={title} artwork="mudanza">
			<AuthText>{description}</AuthText>
			{children}
		</AuthCard>
	);
}

function LoginLink({
	callbackUrl,
	className = SECONDARY_LINK_CLASS,
}: {
	callbackUrl: string;
	className?: string;
}) {
	return (
		<Link className={className} href={loginHref(callbackUrl)}>
			Ya tengo una cuenta
		</Link>
	);
}

function formatExpiry(expiresAt: string): string {
	return new Intl.DateTimeFormat("es-CL", {
		day: "numeric",
		month: "long",
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
		timeZone: "America/Santiago",
	}).format(new Date(expiresAt));
}

/** The whole registration page: the form, or why this visitor cannot or need not use it. */
export async function RegistrationPanel({
	callbackUrl = "/",
	token,
}: {
	callbackUrl?: string;
	token?: string;
}) {
	const configured = await hasAnyAccount();
	if (configured.err) throw new Error("Could not check bootstrap status.");
	if (!configured.val) redirect("/setup");

	const session = await auth();
	if (session?.storageUnavailable) return <SessionUnavailable />;
	if (session?.user) {
		if (callbackUrl !== "/") redirect(callbackUrl);
		return (
			<Panel
				description={
					<>
						Iniciaste sesión como <strong className="text-ink">@{session.user.username}</strong>.
						Puedes crear otra casa con esta misma cuenta, sin una invitación.
					</>
				}
				title="Ya tienes una cuenta"
			>
				<div className="mt-7 grid">
					<Link className={PRIMARY_LINK_CLASS} href="/households">
						Ir a Tus casas
					</Link>
				</div>
			</Panel>
		);
	}

	const mode = getRegistrationMode();
	const access = registrationAccess(mode, token !== undefined);
	if (access !== "allowed") {
		return (
			<Panel
				description={
					access === "closed"
						? "Si te invitaron a una casa, abre el enlace que te enviaron para unirte."
						: "Pide un enlace a quien administra este sitio. Si te invitaron a una casa que ya existe, abre el enlace que te enviaron."
				}
				title={
					access === "closed"
						? "No se pueden crear casas nuevas por ahora"
						: "Necesitas una invitación para crear una casa"
				}
			>
				<div className="mt-7 grid">
					<LoginLink callbackUrl={callbackUrl} className={PRIMARY_LINK_CLASS} />
				</div>
			</Panel>
		);
	}

	const invitation =
		token !== undefined && InvitationTokenSchema.safeParse(token).success
			? await findUsableCreationInvitation(token)
			: null;
	if (invitation?.err) throw new Error("Could not load the invitation.");
	if (token !== undefined && !invitation?.val) {
		return (
			<Panel
				description={
					mode === "public"
						? "Puede haber vencido, haberse usado o estar anulada. Aquí también puedes crear una casa sin invitación."
						: "Puede haber vencido, haberse usado o estar anulada. Pide un enlace nuevo a quien te la envió."
				}
				title="Esta invitación ya no es válida"
			>
				<div className="mt-7 grid gap-3">
					{mode === "public" ? (
						<Link className={PRIMARY_LINK_CLASS} href="/register">
							Crear una casa
						</Link>
					) : null}
					<LoginLink
						callbackUrl={callbackUrl}
						className={mode === "public" ? SECONDARY_LINK_CLASS : PRIMARY_LINK_CLASS}
					/>
				</div>
			</Panel>
		);
	}

	return (
		<Panel
			description="Tu cuenta la administra y participa en sus gastos. Después invitas a los demás desde Ajustes."
			title="Crea tu casa"
		>
			{invitation?.val && (
				<p className="text-ink-muted mb-4 text-[.9375rem]">
					Esta invitación sirve una sola vez y vence el {formatExpiry(invitation.val.expiresAt)}{" "}
					(hora de Santiago).
				</p>
			)}
			<AccountCreationForm
				kind="create"
				allowWithoutInvitation={mode === "public"}
				callbackUrl={callbackUrl}
				token={token}
			/>
			<AuthFooter>
				{!invitation?.val && (
					<p className="text-ink-muted text-[.9375rem]">
						¿Te invitaron a una casa? Abre el enlace que te enviaron para unirte.
					</p>
				)}
				<ButtonLink arrow variant="text" href={loginHref(callbackUrl)}>
					Ya tengo una cuenta
				</ButtonLink>
			</AuthFooter>
		</Panel>
	);
}
