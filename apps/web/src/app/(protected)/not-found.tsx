import { SystemMessage } from "@/components/layout/system-message";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
	return (
		<main>
			<SystemMessage
				title="No encontramos lo que buscas"
				description="Puede que el gasto haya sido eliminado o que el enlace ya no sea válido."
			>
				<ButtonLink href="/expenses" arrow>
					Volver a gastos
				</ButtonLink>
			</SystemMessage>
		</main>
	);
}
