import { SystemMessage } from "@/components/layout/system-message";
import { ButtonLink } from "@/components/ui/button";

export default function FormerNotFound() {
	return (
		<main>
			<SystemMessage
				title="No encontramos esa casa entre las que dejaste"
				description="Si volviste a entrar, ábrela desde tus casas para seguir con tus cuentas."
			>
				<ButtonLink href="/households" arrow>
					Ir a tus casas
				</ButtonLink>
			</SystemMessage>
		</main>
	);
}
