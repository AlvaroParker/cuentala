"use client";

import { LoadError } from "@/components/layout/system-message";

export default function UsersError({ retry }: { retry: () => void }) {
	return (
		<main>
			<LoadError
				retry={retry}
				title="No pudimos cargar los accesos"
				description="Vuelve a cargar la lista. Si el problema continúa, inténtalo más tarde."
				label="Volver a cargar los accesos"
			/>
		</main>
	);
}
