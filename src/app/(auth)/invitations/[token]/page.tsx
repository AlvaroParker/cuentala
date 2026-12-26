import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { auth } from "@/auth";
import { AuthCard, AuthText, SessionUnavailable } from "@/components/auth/auth-card";
import { InvitationResponse } from "@/components/households/invitation-response";
import { HOUSEHOLD_ROLE_LABELS } from "@/lib/const/roles";
import { findActiveMembership, previewInvitation } from "@/lib/db/households";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Invitación" };

interface InvitationPageProps {
	params: Promise<{ token: string }>;
}

export default async function InvitationPage({ params }: InvitationPageProps) {
	const { token } = await params;
	const valid = /^[A-Za-z0-9_-]{43}$/.test(token);
	const preview = valid ? await previewInvitation(token) : null;
	if (preview?.err) return <SessionUnavailable />;
	const invitation = preview?.val ?? null;
	const session = await auth();
	if (session?.storageUnavailable) return <SessionUnavailable />;
	const existing =
		session?.user && invitation
			? await findActiveMembership(session.user.id, invitation.householdId)
			: null;
	if (existing?.err) return <SessionUnavailable />;
	const alreadyMember = Boolean(existing?.val);
	if (invitation?.status !== "pending")
		return (
			<AuthCard title="Esta invitación ya no es válida." artwork="mudanza">
				<AuthText>
					Puede haber vencido o ya se usó. Pide un nuevo enlace a quien administra la casa.
				</AuthText>
				<ButtonLink className="w-full" href="/" arrow>
					Ir al inicio
				</ButtonLink>
			</AuthCard>
		);
	if (alreadyMember)
		return (
			<AuthCard title={`Ya participas en ${invitation.householdName}.`} artwork="mudanza">
				<AuthText>Tu rol no cambia y el enlace queda disponible para la persona invitada.</AuthText>
				<ButtonLink className="w-full" href="/households" arrow>
					Ir a tus casas
				</ButtonLink>
			</AuthCard>
		);
	return (
		<AuthCard title={`Únete a ${invitation.householdName}`} artwork="mudanza">
			<AuthText>
				Participarás como {HOUSEHOLD_ROLE_LABELS[invitation.role].toLowerCase()}. Tus otras casas no
				cambian.
			</AuthText>
			<InvitationResponse
				loginHref={`/login?callbackUrl=${encodeURIComponent(`/invitations/${token}`)}`}
				signedInAs={session?.user ? { id: session.user.id, username: session.user.username } : null}
				token={token}
			/>
		</AuthCard>
	);
}
