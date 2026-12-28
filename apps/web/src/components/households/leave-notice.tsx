import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

export const leaveDescription =
	"Dejarás de ver sus gastos. Lo que anotaste se conserva y lo pendiente se puede pagar después. Sus aplicaciones conectadas se desconectarán.";

export function LeaveNotice({
	alone,
	debts,
	current,
	onlyHome,
}: {
	alone: boolean | null;
	debts: string | null;
	current: boolean;
	onlyHome: boolean;
}) {
	return (
		<Notice
			tone="pending"
			title={debts}
			action={
				current ? (
					<ButtonLink variant="text" href="/departures" arrow>
						Preparar mi salida
					</ButtonLink>
				) : undefined
			}
		>
			{/* Others can leave while this page is open. Closing the house cannot be undone. */}
			{alone ? (
				<strong className="block">
					Eres la única persona en esta casa. Se cerrará y nadie podrá volver a abrirla.
				</strong>
			) : (
				<p>Si nadie más queda en la casa, se cerrará y nadie podrá volver a abrirla.</p>
			)}
			{onlyHome && <p>Es tu única casa. No verás gastos hasta crear otra o unirte a una.</p>}
			<p>
				Los acuerdos entre varias personas que aún no se aplican quedarán sin efecto. No transfieras
				más dinero por ellos.
			</p>
			{current && <p>Tu último día también sirve para repartir las cuentas que faltan.</p>}
		</Notice>
	);
}
