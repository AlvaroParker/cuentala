"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Mail, X } from "lucide-react";
import { useState } from "react";

export function EmailReminder({ accountId }: { accountId: string }) {
	const [dismissed, setDismissed] = useState(false);
	if (dismissed) return null;

	function dismiss() {
		// This preference only hides the reminder for this account on this device for one week.
		document.cookie = `depto-email-reminder=${encodeURIComponent(accountId)}; Path=/; Max-Age=604800; SameSite=Lax`;
		setDismissed(true);
	}

	return (
		<Notice
			icon={<Mail aria-hidden size={20} />}
			title="Verifica tu correo"
			action={
				<ButtonLink href="/settings/account#correo" arrow variant="text">
					Ir a Ajustes
				</ButtonLink>
			}
			trailing={
				<Button
					aria-label="Ocultar recordatorio por una semana"
					className="size-11 shrink-0 p-0"
					size="sm"
					variant="ghost"
					onClick={dismiss}
				>
					<X aria-hidden size={18} />
				</Button>
			}
		>
			Para recibir avisos de gastos y recuperar tu cuenta si olvidas la contraseña.
		</Notice>
	);
}
