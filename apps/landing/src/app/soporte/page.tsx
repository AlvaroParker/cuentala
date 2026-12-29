import {
	ContactEmail,
	DocumentPage,
	type DocumentSection,
	documentMetadata,
	Notice,
	TextLink,
} from "@/components/document";
import { links, publication } from "@/config";

const title = "Soporte";
const lead = "Respuestas a los problemas más comunes y cómo pedir ayuda.";

export const metadata = documentMetadata(title, lead, links.support);

const sections: DocumentSection[] = [
	{
		id: "contacto",
		title: "Escríbenos",
		body: (
			<>
				<p>
					Escribe a <ContactEmail />. Cuéntanos qué querías hacer, qué pasó y desde qué teléfono o
					computador.
				</p>
				<p>
					No envíes tu contraseña, tu RUT ni datos de tu banco. No los necesitamos para ayudarte.
				</p>
			</>
		),
	},
	{
		id: "ingresar",
		title: "No puedo entrar",
		body: (
			<>
				<p>
					<TextLink href={links.recover}>Pide un enlace para crear otra contraseña</TextLink>. Llega
					al correo que verificaste en la app. Si no aparece, busca también en spam.
				</p>
				<p>
					Después de varios intentos fallidos la cuenta se bloquea 15 minutos. Si nunca verificaste
					tu correo, escríbenos.
				</p>
			</>
		),
	},
	{
		id: "invitacion",
		title: "Quiero sumarme a una casa",
		body: (
			<p>
				Pide un enlace a quien administra la casa. Cada enlace sirve una sola vez y tiene fecha de
				vencimiento, así que si no funciona hay que pedir otro.
				{links.register ? (
					<>
						{" "}
						Si quieres empezar una casa nueva,{" "}
						<TextLink href={links.register}>crea una cuenta</TextLink>.
					</>
				) : (
					" Por ahora no se pueden crear cuentas sin una invitación."
				)}
			</p>
		),
	},
	{
		id: "saldos",
		title: "Un gasto o un saldo no cuadra",
		body: (
			<p>
				Abre el gasto y mira su historial: muestra qué cambió, cuándo y quién lo hizo. Cuentala no
				sabe si una transferencia llegó a tu banco. Si falta un pago, regístralo en la app.
			</p>
		),
	},
	{
		id: "asistentes",
		title: "Conectar o desconectar un asistente",
		body: (
			<p>
				Los asistentes compatibles están en la <TextLink href="/#asistentes">portada</TextLink>.
				Para ver cuáles tienen acceso o quitárselo, entra a{" "}
				<TextLink href={links.assistants}>Ajustes → Asistentes de IA</TextLink>.
			</p>
		),
	},
	{
		id: "tus-datos",
		title: "Descargar o borrar mis datos",
		body: (
			<>
				<p>
					Descarga tus movimientos en{" "}
					<TextLink href={links.export}>Ajustes → Exportar datos</TextLink> y elimina tu cuenta en{" "}
					<TextLink href={links.deleteAccount}>Ajustes → Tu cuenta</TextLink>. La{" "}
					<TextLink href={`${links.privacy}#eliminar`}>política de privacidad</TextLink> explica qué
					se borra y qué se mantiene.
				</p>
				<p>
					Para cualquier otra solicitud sobre tus datos, escríbenos desde el correo de tu cuenta.
					Así sabemos que eres tú.
				</p>
			</>
		),
	},
	{
		id: "seguridad",
		title: "Encontré un problema de seguridad",
		body: (
			<p>
				Escríbenos antes de publicarlo y cuéntanos cómo repetirlo. No abras ni descargues datos de
				otras personas para demostrarlo.
			</p>
		),
	},
];

export default function SupportPage() {
	return (
		<DocumentPage
			lead={lead}
			sections={sections}
			status={
				!publication && (
					<Notice>
						<strong>Todavía no hay un correo de soporte.</strong> Mientras tanto, pide ayuda a quien
						administra tu casa.
					</Notice>
				)
			}
			title={title}
		/>
	);
}
