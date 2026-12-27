import { SystemMessage } from "@/components/layout/system-message";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
	return (
		<main>
			<SystemMessage
				title="No encontramos esta página"
				description="Puede que el enlace esté incompleto o que la página ya no exista."
			>
				<ButtonLink href="/" arrow>
					Ir a Resumen
				</ButtonLink>
			</SystemMessage>
		</main>
	);
}
