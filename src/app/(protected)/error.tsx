"use client";

import { LoadError } from "@/components/layout/system-message";

export default function ErrorBoundary({ retry }: { retry: () => void }) {
	return (
		<main>
			<LoadError
				retry={retry}
				title="Algo no salió bien"
				description="No pudimos cargar esta información. Tus datos no se modificaron."
			/>
		</main>
	);
}
