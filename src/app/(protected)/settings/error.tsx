"use client";

import { LoadError } from "@/components/layout/system-message";

export default function SettingsError({ retry }: { retry: () => void }) {
	return (
		<main>
			<LoadError
				retry={retry}
				title="No pudimos cargar tus ajustes"
				description="Vuelve a cargar esta sección. Si el problema continúa, inténtalo más tarde."
				label="Volver a cargar los ajustes"
			/>
		</main>
	);
}
