import {
	DocumentPage,
	type DocumentSection,
	documentMetadata,
	LegalStatus,
	Points,
	Publisher,
	TextLink,
} from "@/components/document";
import { links } from "@/config";

const title = "Términos de uso";
const lead = "Qué puedes esperar de Cuentala y qué te pedimos al usarla.";

export const metadata = documentMetadata(title, lead, links.terms);

const sections: DocumentSection[] = [
	{
		id: "quien",
		title: "Quién ofrece Cuentala",
		body: <Publisher>ofrece Cuentala.</Publisher>,
	},
	{
		id: "que-hace",
		title: "Qué hace y qué no hace",
		body: (
			<>
				<p>
					Cuentala anota los gastos de una casa, los divide y calcula cuánto le toca a cada persona.
				</p>
				<p>
					<strong>No mueve plata.</strong> No es un banco ni un medio de pago, no se conecta a tu
					cuenta y no comprueba si una transferencia llegó. Marcar un pago solo lo deja anotado: la
					transferencia la haces tú desde tu banco.
				</p>
				<p>
					Los saldos y los estados de cuenta salen de lo que la casa registró. Revísalos antes de
					pagar.
				</p>
			</>
		),
	},
	{
		id: "cuenta",
		title: "Tu cuenta",
		body: (
			<>
				<p>
					Cada cuenta es de una sola persona. Usa tus propios datos y un correo que puedas abrir. No
					compartas tu contraseña: lo que alguien haga con ella queda anotado a tu nombre.
				</p>
				<p>
					Quien crea una casa la administra. Puede invitar a otras personas, cambiar sus roles,
					quitarles el acceso y agregar sus datos para transferir.
				</p>
			</>
		),
	},
	{
		id: "contenido",
		title: "Lo que registran",
		body: (
			<>
				<p>
					Lo que anotas lo ven las demás personas de tu casa. Registra montos verdaderos y sube solo
					archivos que puedas compartir. Antes de subir una boleta o un comprobante, tapa el RUT,
					los números de cuenta y los saldos que no hagan falta.
				</p>
				<p>
					Cuentala guarda quién hizo cada cambio, pero no decide quién tiene la razón. Si no están
					de acuerdo con un gasto, tienen que resolverlo entre ustedes.
				</p>
				<p>
					La <TextLink href={links.privacy}>política de privacidad</TextLink> explica quién ve cada
					dato y cuánto tiempo se guarda.
				</p>
			</>
		),
	},
	{
		id: "asistentes",
		title: "Asistentes de IA",
		body: (
			<>
				<p>
					Si conectas ChatGPT u otro asistente, actúa con tu cuenta y con los permisos que
					aprobaste. Lo que registre queda a tu nombre.
				</p>
				<p>
					Un asistente puede equivocarse. Lee lo que va a anotar antes de confirmarlo y revisa el
					resultado en la app. Su uso también depende de las condiciones de la empresa que lo
					ofrece.
				</p>
			</>
		),
	},
	{
		id: "limites",
		title: "Lo que no está permitido",
		body: (
			<>
				<Points>
					<li>Entrar a cuentas o casas ajenas, o tratar de saltarse los permisos.</li>
					<li>Subir archivos ilegales, dañinos o que no tengas derecho a compartir.</li>
					<li>Usar Cuentala para acosar o hacerse pasar por alguien.</li>
					<li>Sobrecargar el servicio o buscar cómo evitar sus límites de uso.</li>
				</Points>
				<p>
					Para evitar abusos, la app limita cuántos correos, archivos y solicitudes acepta en un
					periodo.
				</p>
			</>
		),
	},
	{
		id: "precio",
		title: "Precio",
		body: (
			<p>
				Hoy Cuentala es gratis. No cobra comisiones por los pagos ni vende nada dentro de la app.
			</p>
		),
	},
	{
		id: "fallas",
		title: "Si algo falla",
		body: (
			<>
				<p>
					La app puede tener errores o dejar de funcionar por un tiempo. Te recomendamos{" "}
					<TextLink href={links.export}>descargar una copia de tus movimientos</TextLink> de vez en
					cuando. Si algo no funciona, <TextLink href={links.support}>pide ayuda</TextLink>.
				</p>
				<p>Nada de lo que dice esta página limita los derechos que te da la ley.</p>
			</>
		),
	},
	{
		id: "irse",
		title: "Si quieres dejar de usarla",
		body: (
			<p>
				Puedes salir de una casa o{" "}
				<TextLink href={links.deleteAccount}>eliminar tu cuenta</TextLink> cuando quieras. Eso no
				paga lo que debes ni cobra lo que te deben: esas cuentas siguen siendo entre ustedes.
			</p>
		),
	},
	{
		id: "cambios",
		title: "Si estos términos cambian",
		body: <p>Publicaremos aquí la versión nueva, con la fecha desde la que rige.</p>,
	},
];

export default function TermsPage() {
	return <DocumentPage lead={lead} sections={sections} status={<LegalStatus />} title={title} />;
}
