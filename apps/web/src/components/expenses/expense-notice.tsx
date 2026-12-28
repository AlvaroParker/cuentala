"use client";

import { useEffect, useRef } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

const messages = {
	anotado: "Gasto anotado. Ya cuenta en los saldos.",
	corregido: "Cambios guardados.",
	eliminado: "Gasto eliminado. Ya no cuenta en los saldos.",
};

/** Render with the destination page. Consuming the URL must not collapse the notice. */
export function ExpenseNotice({ kind }: { kind: keyof typeof messages }) {
	const status = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const url = new URL(window.location.href);
		if (url.searchParams.get("aviso") !== kind) return;
		url.searchParams.delete("aviso");
		window.history.replaceState(null, "", url);
		status.current?.focus({ preventScroll: true });
	}, [kind]);
	return (
		<div role="status" tabIndex={-1} ref={status} className="mb-6 outline-none">
			<Notice
				tone="success"
				action={
					kind === "eliminado" && (
						<ButtonLink variant="text" arrow href="/expenses/deleted">
							Ver eliminados
						</ButtonLink>
					)
				}
			>
				<strong>{messages[kind]}</strong>
			</Notice>
		</div>
	);
}
