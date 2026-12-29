# Preparar Cuentala para el público

Esta guía reúne lo que falta decidir y configurar antes de abrir el registro y enviar Cuentala al
[directorio de plugins de ChatGPT](https://developers.openai.com/plugins/deploy/submission). El código ya
permite crear, usar y eliminar una cuenta sin ayuda. La configuración del repositorio mantiene
el registro cerrado y pide aceptar los textos del 28 de diciembre de 2026 a quien crea una cuenta. Las
páginas legales dicen que son un borrador hasta que la portada se compila con los datos de quien opera el
servicio.

El paquete del plugin, las cuentas de demostración, el material de revisión y el envío quedan fuera de
esta guía.

## Antes de publicar

### Lo que debe completar quien opera el servicio

Sin estos datos no se puede publicar, porque las
[normas para plugins](https://developers.openai.com/plugins/plugin-guidelines) piden una política de
privacidad y un contacto de soporte del mismo responsable que figura en el directorio.

- [ ] Nombre de la persona o empresa responsable. Debe coincidir con la identidad que verifique OpenAI.
- [ ] Comuna de su domicilio. Se publica sin la calle ni el número.
- [ ] Un correo que alguien lea. La Ley 19.628 da dos días hábiles para responder solicitudes sobre
      datos personales. Para recibir en `info@cuentala.cl`, el dominio necesita registros MX, por ejemplo con
      [Email Routing](https://developers.cloudflare.com/email-routing/get-started/enable-email-routing/).
- [x] Fecha desde la que rigen los textos: 28 de diciembre de 2026.
- [ ] Contratos de tratamiento de datos con [Cloudflare](https://www.cloudflare.com/cloudflare-customer-dpa/) y
      [Resend](https://resend.com/legal/dpa).
- [ ] Desactivar [Web Analytics](https://developers.cloudflare.com/web-analytics/get-started/) de Cloudflare
      en el dominio. Viene activado, y la política dice que no hay analítica. Además anota la ruta de cada
      página, que en las invitaciones incluye el token. Mientras siga activo, el HTML que recibe un navegador
      menciona `cloudflareinsights`.
- [ ] Confirmar que el servicio es gratis. Los términos lo dicen.

### Lo que debe revisar un abogado

Los textos describen lo que hace el código. No incluyen compromisos que nadie haya decidido. Falta
revisar:

- Si basta el consentimiento al crear la cuenta para guardar datos de terceros que no lo dieron, como el
  RUT que una administradora anota por otra persona.
- Si basta publicar la comuna de quien opera el servicio, sin su dirección completa.
- La conservación de registros compartidos después de que alguien elimina su cuenta.
- El envío de datos a Estados Unidos y el papel de OpenAI cuando alguien conecta ChatGPT.
- Edad mínima, responsabilidad, suspensión de cuentas, ley aplicable y tribunales. Los términos no los
  tratan.
- Si se aplica la Ley del Consumidor a un servicio gratuito.
- Qué cambia con la Ley 21.719, que la
  [Ley 21.855](https://www.diariooficial.interior.gob.cl/publicaciones/2026/11/23/44606/01/2907953.pdf)
  postergó hasta el 15 de octubre de 2027.

### Lo que queda por decidir

- **Cuentas que ya existen.** No tienen una aceptación registrada y la app no se la pide. Decide si basta
  avisarles o si deben aceptar los textos.
- **RUT y comprobantes en ChatGPT.** Las herramientas MCP no los entregan, porque las normas no permiten
  pedir identificadores del gobierno. [Datos que omiten las herramientas](mcp-tools.md#data-the-tools-leave-out)
- **Tiempo de respuesta del soporte.** La página no promete ninguno.

## Publicar

El orden importa: la app enlaza las páginas de la portada y ya exige aceptarlas. Si usas
[Workers Builds](deployment.md#despliegue-desde-git), fusionar en `main` publica la app y la portada a la vez.
Antes de fusionar, aplica las migraciones y define las variables de la portada en **Settings → Build → Build
variables and secrets** del Worker `cuentala-landing`. Sin ellas, la app pediría aceptar un borrador.

1. Completa las variables de [`apps/landing/.env.example`](../apps/landing/.env.example) y publica la
   [portada](deployment.md#portada). Van las cuatro o ninguna; si falta una, la compilación se detiene.

   ```text
   NEXT_PUBLIC_PUBLISHER_NAME
   NEXT_PUBLIC_PUBLISHER_COMUNA
   NEXT_PUBLIC_SUPPORT_EMAIL
   NEXT_PUBLIC_LEGAL_VERSION
   ```

2. Abre `/privacidad`, `/terminos` y `/soporte`. No deben decir que son un borrador.
3. Escribe al correo de soporte desde otra cuenta y comprueba que llega.
4. Comprueba que `LEGAL_VERSION`, en [`apps/web/wrangler.jsonc`](../apps/web/wrangler.jsonc), tenga la misma
   fecha que la portada. Mientras no esté vacía,
   [crear una cuenta](household-registration.md#pedir-que-se-acepten-los-términos) exige aceptar los textos.
5. Sigue la [guía de actualización](deployment.md#actualizaciones) y publica la app.
6. Cuando quieras abrir el registro, cambia `REGISTRATION_MODE` a `public`, publica la app y luego compila la
   portada con `NEXT_PUBLIC_REGISTER_URL=/register`.
7. Vuelve a conectar los asistentes. Los nombres y permisos de algunas herramientas cambiaron en
   [MCP 3.0.0](mcp-tools.md).

Para publicar otra versión de los textos, cambia la fecha en la portada y en `LEGAL_VERSION`. Solo las cuentas
nuevas aceptan esa versión.

## Durante el envío

- OpenAI pide [verificar el dominio](https://developers.openai.com/plugins/deploy/submission#domain-verification)
  con un texto en `/.well-known/openai-apps-challenge`. Acepta un dominio superior al del servidor MCP, así
  que puedes guardarlo en `apps/landing/public/.well-known/openai-apps-challenge`.
- El conector se registra una vez y lo usan todas las personas. Una aplicación que ya se usó
  [no se borra](oauth.md), aunque nadie la tenga conectada. No la elimines a mano.
- Después de publicar, no cambies el nombre de una herramienta ni quites campos sin dejar una versión
  compatible.

## Si cambias lo que guarda la app

La [política de privacidad](../apps/landing/src/app/privacidad/page.tsx) nombra datos, plazos y proveedores
concretos. Actualízala junto con el código cuando cambies alguno de estos lugares:

| Lo que dice la política            | De dónde sale                                                                                                                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sesiones, enlaces y límites de uso | [`cleanupAccountAccessRecords`](../apps/web/src/lib/db/account-rate-limits.ts) y [`cleanupOAuthRecords`](../apps/web/src/lib/db/oauth.ts), cada día                                  |
| Resúmenes por correo               | `RETENTION_MS` en [`notification-deliveries.ts`](../apps/web/src/lib/db/notification-deliveries.ts)                                                                                  |
| Eliminación de cuentas             | [Eliminar una cuenta](account-deletion.md)                                                                                                                                           |
| Registros técnicos, hasta 7 días   | [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/#limits). `invocation_logs` está apagado para no guardar la IP ni los enlaces de invitación |
| Respaldo de la base, hasta 30 días | [Time Travel de D1](https://developers.cloudflare.com/d1/reference/time-travel/). Son 7 días en el plan gratuito                                                                     |
| Correos en Resend, 30 días         | [Resend](https://resend.com/security/gdpr)                                                                                                                                           |

Los registros que escribe la app no deben incluir nombres, montos, direcciones de correo ni enlaces.

## Mejoras recomendadas

No impiden enviar el plugin.

- Permitir que cada persona vea, agregue y borre sus propios datos bancarios. Hoy lo hace quien administra
  la casa.
- Mover el token de las invitaciones al fragmento de la URL, como en los enlaces de recuperación.
- Agregar reglas de límite de solicitudes en el WAF de Cloudflare para `/oauth/*` y `/api/auth/*`.
- Admitir [Client ID Metadata Documents](https://developers.openai.com/plugins/build/auth) además del registro
  dinámico.
- Anotar en `file_deletions` los archivos que no se pudieron borrar al reemplazarlos.
