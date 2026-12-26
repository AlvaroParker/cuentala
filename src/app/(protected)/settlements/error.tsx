"use client";

import { LoadError } from "@/components/layout/system-message";

export default function SettlementsError({ retry }: { retry: () => void }) {
	return (
		<main>
			<LoadError
				retry={retry}
				title="No pudimos cargar la simulación"
				description="Tus deudas y pagos no cambiaron. Vuelve a intentarlo o revisa tu saldo de hoy en Resumen."
				showHome
			/>
		</main>
	);
}
