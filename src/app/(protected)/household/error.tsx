"use client";

import { LoadError } from "@/components/layout/system-message";

export default function HouseholdError({ retry }: { retry: () => void }) {
	return (
		<main>
			<LoadError
				retry={retry}
				title="No pudimos abrir la casa"
				description="Vuelve a cargar la página. Si el problema continúa, inténtalo más tarde."
				label="Volver a cargar la página"
			/>
		</main>
	);
}
