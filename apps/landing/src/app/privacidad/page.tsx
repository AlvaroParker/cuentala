import {
	ContactEmail,
	DocumentPage,
	type DocumentSection,
	documentMetadata,
	LegalStatus,
	Facts,
	Points,
	Publisher,
	TextLink,
} from "@/components/document";
import { links } from "@/config";

const title = "Política de privacidad";
const lead =
	"Qué guarda Cuentala sobre ti y tu casa, para qué lo usa, quién lo ve y cómo borrarlo.";

export const metadata = documentMetadata(title, lead, links.privacy);

const sections: DocumentSection[] = [
	{
		id: "responsable",
		title: "Quién responde por tus datos",
		body: (
			<>
				<Publisher>opera Cuentala y es responsable de los datos personales que guarda.</Publisher>
				<p>Esta política vale para la app, para este sitio y para los asistentes que conectes.</p>
			</>
		),
	},
	{
		id: "datos",
		title: "Qué guardamos y para qué",
		body: (
			<>
				<Facts
					items={[
						{
							name: "Tu cuenta",
							body: "Tu nombre, usuario, correo y contraseña, para que puedas entrar, recuperar el acceso y para que tu casa sepa quién eres. La contraseña se guarda como un código que no permite leerla. También queda qué versión de estos textos aceptaste y cuándo.",
						},
						{
							name: "Tu casa",
							body: "Su nombre, quiénes viven o vivieron ahí, desde cuándo y con qué rol. También lo que anoten sobre sus servicios, como la compañía o el número de cliente.",
						},
						{
							name: "Gastos y pagos",
							body: "Montos, fechas, comercios, productos, quién pagó, cómo se divide, transferencias, acuerdos y presupuestos. El RUT del comercio, si alguien lo anota. Cada cambio queda con su autor para que la casa pueda revisarlo.",
						},
						{
							name: "Boletas y comprobantes",
							body: "Las fotos y los PDF que suben como respaldo. Pueden mostrar más de lo necesario: un RUT, un número de cuenta o un saldo. Tapa esos datos antes de subir el archivo. Cuentala no lee lo que dice.",
						},
						{
							name: "Datos para transferir",
							body: "RUT, banco, tipo y número de cuenta. Son opcionales. Los agrega quien administra la casa, para que las demás personas sepan dónde pagarte.",
						},
						{
							name: "Seguridad",
							body: "El nombre del navegador y las fechas de tus sesiones, para que reconozcas dónde está abierta tu cuenta. Un código derivado de tu usuario y tu dirección IP, para frenar intentos de ingreso y abusos.",
						},
					]}
				/>
				<p>
					No pedimos la clave de tu banco ni los datos de tus tarjetas. Tampoco nos conectamos a tu
					cuenta bancaria.
				</p>
				<p>
					La app y este sitio no tienen publicidad ni herramientas de analítica o seguimiento. La
					app usa cookies solo para mantener tu sesión y recordar qué casa estás viendo.
				</p>
			</>
		),
	},
	{
		id: "permiso",
		title: "Con qué permiso los usamos",
		body: (
			<>
				<p>
					Con el consentimiento que das al crear tu cuenta, según la{" "}
					<TextLink href="https://www.bcn.cl/leychile/navegar?idNorma=141599">
						Ley 19.628 sobre protección de la vida privada
					</TextLink>
					. Puedes retirarlo cuando quieras: elimina tu cuenta o escríbenos.
				</p>
				<p>
					Lo que anotas sobre otras personas también son sus datos. Registra solo lo que la casa
					necesita para dividir sus gastos y no subas información de salud ni de tarjetas.
				</p>
			</>
		),
	},
	{
		id: "quien-los-ve",
		title: "Quién puede verlos",
		body: (
			<>
				<Facts
					items={[
						{
							name: "Las personas de tu casa",
							body: "Ven los gastos, sus boletas y comprobantes, los pagos, tu correo y tus datos para transferir. El comprobante que adjuntas directamente a una transferencia lo ven solo quien la envía y quien la recibe. Los borradores que no compartes y tu presupuesto personal los ves solo tú.",
						},
						{
							name: "Quien ya dejó la casa",
							body: "Pierde el acceso a la casa. Solo ve lo necesario para cerrar las cuentas que tenía pendientes.",
						},
						{
							name: "Cloudflare",
							body: (
								<>
									Aloja la app, la base de datos y los archivos.{" "}
									<TextLink href="https://www.cloudflare.com/es-es/privacypolicy/">
										Su política
									</TextLink>
								</>
							),
						},
						{
							name: "Resend",
							body: (
								<>
									Envía los correos de la app, así que recibe tu dirección y el mensaje. Los guarda
									en Estados Unidos.{" "}
									<TextLink href="https://resend.com/legal/privacy-policy">Su política</TextLink>
								</>
							),
						},
						{
							name: "Lo que tú conectes",
							body: "Un asistente de IA u otra aplicación, solo si la autorizas. Lo explicamos en la sección siguiente.",
						},
					]}
				/>
				<p>Cloudflare y Resend pueden guardar y procesar estos datos fuera de Chile.</p>
			</>
		),
	},
	{
		id: "asistentes",
		title: "Si conectas un asistente de IA",
		body: (
			<>
				<p>
					Es opcional. Antes de conectarlo ves a qué casa entrará y qué permisos pide. Desde
					entonces, lo que consulte para responderte sale de Cuentala y llega a la empresa que lo
					ofrece. Pueden ser nombres, gastos, saldos, cuentas por vencer y boletas de tu casa.
				</p>
				<p>
					El asistente no recibe el RUT, los datos para transferir ni los comprobantes de pago que
					guardas en la app. Una boleta sí puede mostrar datos personales si nadie los tapó. Una
					aplicación que use directamente nuestra API, en cambio, también puede abrir los
					comprobantes que tú ves si le das permiso para leer gastos.
				</p>
				<p>
					Cada empresa trata esa información según sus propias reglas. Las de ChatGPT están en la{" "}
					<TextLink href="https://openai.com/es-419/policies/row-privacy-policy/">
						política de privacidad de OpenAI
					</TextLink>
					. Puedes desconectarlo en{" "}
					<TextLink href={links.assistants}>Ajustes → Asistentes de IA</TextLink>. Eso corta el
					acceso, pero no borra lo que el asistente ya leyó.
				</p>
			</>
		),
	},
	{
		id: "plazos",
		title: "Cuánto tiempo los guardamos",
		body: (
			<>
				<Facts
					items={[
						{
							name: "Tu cuenta y tu casa",
							body: "Mientras tengas tu cuenta. No borramos nada porque dejes de entrar.",
						},
						{
							name: "Gastos eliminados",
							body: "Salen de los saldos, pero quedan en el historial mientras la casa exista en Cuentala.",
						},
						{
							name: "Sesiones y controles de seguridad",
							body: "Hasta 8 días después de terminar o vencer.",
						},
						{
							name: "Conexiones con asistentes",
							body: "El acceso vence tras 90 días sin uso. Las claves se borran cerca de 30 días después. Queda anotado que autorizaste la conexión hasta que elimines tu cuenta.",
						},
						{
							name: "Resúmenes por correo",
							body: "El registro de cada envío, 180 días.",
						},
						{
							name: "Correos enviados",
							body: (
								<>
									Resend{" "}
									<TextLink href="https://resend.com/security/gdpr">
										informa que los conserva 30 días
									</TextLink>
									.
								</>
							),
						},
						{
							name: "Registros técnicos",
							body: "Errores y eventos del servicio, hasta 7 días en Cloudflare. No anotamos ahí tu nombre, tus montos ni tus archivos.",
						},
						{
							name: "Respaldo de la base",
							body: "Cloudflare permite volver la base de datos hasta 30 días atrás. Durante ese tiempo, lo que borraste todavía existe en el respaldo.",
						},
					]}
				/>
			</>
		),
	},
	{
		id: "eliminar",
		title: "Qué pasa si eliminas tu cuenta",
		body: (
			<>
				<p>
					Se borran de inmediato tu nombre, correo, usuario, contraseña, datos para transferir,
					borradores privados y presupuestos personales. También se cierran tus sesiones y se
					desconectan tus aplicaciones.
				</p>
				<p>
					Si nadie más tiene una cuenta en tu casa, se borra completa, con sus gastos, pagos y
					archivos. Si alguien más la tiene, los registros compartidos se mantienen porque también
					son suyos, y tu nombre pasa a ser «Cuenta eliminada». Los comprobantes que subiste, los
					estados finales y los textos que alguien escribió pueden seguir mencionándote.
				</p>
				<p>
					<TextLink href={links.deleteAccount}>Ajustes → Tu cuenta → Eliminar tu cuenta</TextLink>{" "}
					te muestra qué pasará con cada casa antes de confirmar.
				</p>
			</>
		),
	},
	{
		id: "derechos",
		title: "Qué puedes hacer con tus datos",
		body: (
			<>
				<Points>
					<li>
						Corregir tu nombre, usuario y correo en{" "}
						<TextLink href={links.account}>Ajustes → Tu cuenta</TextLink>.
					</li>
					<li>
						Descargar tus movimientos, con sus archivos si quieres, en{" "}
						<TextLink href={links.export}>Ajustes → Exportar datos</TextLink>.
					</li>
					<li>
						Desconectar un asistente en{" "}
						<TextLink href={links.assistants}>Ajustes → Asistentes de IA</TextLink>.
					</li>
					<li>
						Pedirnos ver, corregir, bloquear o borrar cualquier dato tuyo. Escribe a{" "}
						<ContactEmail />. Es gratis.
					</li>
				</Points>
				<p>
					La Ley 19.628 da dos días hábiles para responder esa solicitud. Si no recibes respuesta, o
					te la negamos sin una razón que la ley permita, puedes reclamar ante el juzgado civil del
					domicilio de quien opera Cuentala.
				</p>
			</>
		),
	},
	{
		id: "seguridad",
		title: "Cómo los cuidamos",
		body: (
			<p>
				La conexión con la app va cifrada. Las boletas y los comprobantes no tienen un enlace
				público: cada vez que alguien abre uno, comprobamos que pueda verlo. Aun así, ningún sistema
				es infalible. Si encuentras un problema, <TextLink href={links.support}>avísanos</TextLink>.
			</p>
		),
	},
	{
		id: "ninos",
		title: "Niñas y niños",
		body: (
			<p>
				Cuentala es para personas que comparten los gastos de una casa. No está dirigida a niñas ni
				niños.
			</p>
		),
	},
	{
		id: "cambios",
		title: "Si esta política cambia",
		body: <p>Publicaremos aquí la versión nueva, con la fecha desde la que rige.</p>,
	},
];

export default function PrivacyPage() {
	return <DocumentPage lead={lead} sections={sections} status={<LegalStatus />} title={title} />;
}
