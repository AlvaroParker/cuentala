"use client";

import { LoadError } from "@/components/layout/system-message";

export default function StatementError({ retry }: { retry: () => void }) {
	return (
		<main>
			<LoadError
				retry={retry}
				title="No pudimos cargar tu estado de cuenta"
				description="Tus gastos y pagos no cambiaron. Vuelve a intentarlo o revisa tu saldo de hoy en Resumen."
				showHome
			/>
		</main>
	);
}
