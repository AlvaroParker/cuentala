"use client";

import { signOut } from "next-auth/react";
import { announceSessionChange } from "@/components/layout/household-tab-sync";
import { Avatar, PersonColorProvider } from "@/components/ui/avatar";
import { personColors } from "@/lib/util/person-colors";
import { FormAlert } from "@/components/ui/form-alert";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AccountCreationForm } from "@/components/auth/account-creation-form";
import { Button, ButtonLink } from "@/components/ui/button";
import { acceptInvitation } from "@/lib/api/households";

interface InvitationResponseProps {
	loginHref: string;
	/** The signed-in username, or null for a visitor without a session. */
	signedInAs: { id: string; username: string } | null;
	token: string;
}

export function InvitationResponse({ loginHref, signedInAs, token }: InvitationResponseProps) {
	const router = useRouter();
	const [error, setError] = useState("");
	const [pending, startTransition] = useTransition();
	const [switching, switchAccount] = useTransition();

	function join() {
		setError("");
		startTransition(async () => {
			if (!signedInAs) return;
			const result = await acceptInvitation(token, signedInAs.id);
			if (result.err) {
				setError(result.val.message);
				return;
			}
			router.replace("/");
			router.refresh();
		});
	}

	if (signedInAs) {
		return (
			<div className="grid gap-4">
				<div className="border-line flex items-center gap-3 border-y py-3.5">
					<PersonColorProvider colors={personColors(signedInAs.id, [])}>
						<Avatar name={signedInAs.username} participantId={signedInAs.id} />
					</PersonColorProvider>
					<div className="min-w-0">
						<strong>Entraste como @{signedInAs.username}</strong>
						<p className="text-ink-muted text-sm">
							¿No eres tú?{" "}
							<Button
								className="text-sm font-medium underline"
								variant="text"
								disabled={pending || switching}
								onClick={() =>
									switchAccount(async () => {
										await signOut({ redirectTo: loginHref });
										announceSessionChange("signed-out");
									})
								}
							>
								Cambiar de cuenta
							</Button>
						</p>
					</div>
				</div>
				{error && <FormAlert>{error}</FormAlert>}
				<Button
					arrow
					disabled={switching}
					loading={pending}
					loadingLabel="Uniéndote…"
					onClick={join}
				>
					Unirme a la casa
				</Button>
			</div>
		);
	}

	return (
		<div className="grid gap-7">
			<ButtonLink variant="secondary" href={loginHref}>
				Ya tengo una cuenta
			</ButtonLink>
			<div>
				<h2 className="font-display mb-3.5 text-[1.5625rem] leading-[1.08] md:text-[1.75rem]">
					Crear una cuenta
				</h2>
				<AccountCreationForm kind="join" token={token} />
			</div>
		</div>
	);
}
