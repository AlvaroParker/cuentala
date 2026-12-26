"use client";

import { LoadError } from "@/components/layout/system-message";

export default function SetupError({ retry }: { retry: () => void }) {
	return (
		<LoadError
			retry={retry}
			title="No pudimos iniciar la configuración"
			description="Revisa la conexión del servicio y vuelve a intentarlo."
			label="Volver a intentar la configuración"
		/>
	);
}
