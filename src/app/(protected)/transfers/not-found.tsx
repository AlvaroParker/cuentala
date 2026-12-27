import { SystemMessage } from "@/components/layout/system-message";
import { ButtonLink } from "@/components/ui/button";

export default function TransferNotFound() {
	return (
		<main>
			<SystemMessage
				title="No encontramos lo que buscas"
				description="El enlace ya no es válido o es una transferencia entre otras personas. Solo pueden verla quien la hizo y quien la recibió."
			>
				<ButtonLink href="/transfers" arrow>
					Ver mis pagos
				</ButtonLink>
			</SystemMessage>
		</main>
	);
}
