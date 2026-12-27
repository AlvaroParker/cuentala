"use client";

import { LoadError } from "@/components/layout/system-message";

export default function RegisterError({ retry }: { retry: () => void }) {
	return (
		<LoadError
			retry={retry}
			title="No pudimos abrir el registro"
			description="Revisa tu conexión y vuelve a intentarlo. Abrir el enlace no gasta la invitación."
		/>
	);
}
