"use client";

import { LoadError } from "@/components/layout/system-message";

export default function CategoriesError({ retry }: { retry: () => void }) {
	return (
		<main>
			<LoadError
				retry={retry}
				title="No pudimos cargar las categorías"
				description="Vuelve a cargar la lista. Si el problema continúa, inténtalo más tarde."
				label="Volver a cargar las categorías"
			/>
		</main>
	);
}
