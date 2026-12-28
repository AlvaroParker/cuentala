# Acceso a la cuenta

En **Ajustes → Correo y recuperación** puedes agregar, cambiar o verificar tu correo. Verifícalo
para recuperar tu cuenta si olvidas la contraseña y recibir los avisos de gastos que actives.
Si cambias de dirección, tendrás que verificar la nueva.

## Actualizar una instalación anterior a la migración 0026

Consulta las migraciones pendientes con `pnpm web exec wrangler d1 migrations list expenses-db --remote`
y sigue la [guía de actualización](deployment.md#actualizaciones).
Si la actualización incluye `0026_account_access.sql`, avisa a los usuarios antes de publicar.

- Todas las personas deben ingresar de nuevo. Las sesiones anteriores carecen de un registro de
  dispositivo. Las aplicaciones conectadas por MCP conservan sus permisos.
- Cada persona debe verificar su correo, incluso si ya lo tenía registrado.

Después de publicar, comprueba el ingreso, la lista de sesiones y la verificación del correo.
Evita volver a un Worker sin gestión de sesiones. Podría aceptar cookies anteriores a la
actualización e ignorar las revocaciones por dispositivo.

## Duración de las sesiones

Al ingresar, cada persona decide si marca **Mantener sesión iniciada**. La opción muestra
la duración configurada, por defecto 30 días.

| Sesión     | Termina                                                                  |
| ---------- | ------------------------------------------------------------------------ |
| Recordada  | 30 días después de ingresar, aunque se use todos los días                |
| Sin marcar | Tras 8 horas sin uso y, como máximo, 24 horas después de haber ingresado |

Puedes cambiar ambos plazos en `vars` de `apps/web/wrangler.jsonc`. Escribe los valores entre comillas,
por ejemplo `"SESSION_IDLE_HOURS": "4"` y `"SESSION_REMEMBERED_DAYS": "14"`. En desarrollo local,
defínelos en `apps/web/.env.development.local` para que la compilación de producción no los incorpore.

| Variable                  | Predeterminado | Rango  |
| ------------------------- | -------------- | ------ |
| `SESSION_IDLE_HOURS`      | 8              | 1 a 24 |
| `SESSION_REMEMBERED_DAYS` | 30             | 1 a 90 |

Se aceptan de uno a seis dígitos. Un número fuera del rango se ajusta al límite más cercano.
Un valor vacío o con otro formato usa el predeterminado. Un plazo más corto también se aplica a las
sesiones que ya están abiertas. Si una sesión vence al consultar la cuenta o la lista de dispositivos,
volver a alargar el plazo no la reactiva.

En **Ajustes → Sesiones abiertas**, cada persona ve sus sesiones y puede cerrar una o todas las
demás. Guardamos el navegador y el sistema, por ejemplo «Chrome en Windows», pero no la dirección IP
ni la ubicación. La última actividad se registra como máximo cada 5 minutos.

Cambiar o recuperar la contraseña cierra todas las sesiones, desconecta las aplicaciones y anula las
invitaciones pendientes que creó la cuenta. Deshabilitar una cuenta también cierra sus sesiones.

## Verificación y recuperación

Los enlaces se envían con Resend y necesitan `RESEND_API_KEY`, `RESEND_FROM_EMAIL` y `APP_BASE_URL`.
Siempre apuntan a `APP_BASE_URL`.

- El enlace de **verificación** vence en 24 horas. Abrirlo no basta: hay que presionar **Verificar
  correo**, porque algunos servicios de correo abren los enlaces solos.
- El enlace de **recuperación** vence en 30 minutos, sirve una vez y solo se envía a un correo
  verificado.
- Cambiar el correo o la contraseña anula los enlaces enviados antes.
- Cambiar el correo pide la contraseña actual y deja la dirección nueva sin verificar.

Con el correo configurado, `POST /api/account/recovery` responde `202` a una solicitud válida
dentro de los límites, aunque la cuenta no exista, esté deshabilitada o no tenga un correo
verificado. Se aceptan 20 solicitudes por hora desde cada dirección IP y 5 por identificador
(usuario o correo). Superar un límite devuelve `429`. Además, cada cuenta puede recibir hasta
5 enlaces por hora para cada fin, verificación o recuperación.

Si falta la configuración del correo, la aplicación lo dice en la pantalla de recuperación y en
Ajustes, y no finge haber enviado un enlace.

## Límites de uso

Después de 5 contraseñas incorrectas en 15 minutos, el usuario queda bloqueado por otros 15. Una dirección IP
se bloquea recién a los 30 intentos, porque una casa o una red móvil puede compartirla entre muchas personas.

Cada cuenta puede hacer esto por hora. Los valores están en
[`account-limits.ts`](../apps/web/src/lib/const/account-limits.ts) y el uso normal queda muy por debajo.

| Acción                            | Límite | Al superarlo                                       |
| --------------------------------- | -----: | -------------------------------------------------- |
| Gastos que envían correo al resto |     30 | El gasto se guarda y no se envía el aviso          |
| Archivos subidos                  |    100 | El archivo no se guarda y se puede volver a probar |
| Exportaciones                     |     20 | `429`                                              |
| Cambios de correo                 |     10 | `429`                                              |
| Cambios de nombre o usuario       |     20 | `429`                                              |

Los intentos fallidos también cuentan. Así nadie puede averiguar en masa qué correos o usuarios ya
están registrados.

Las aplicaciones conectadas de una persona comparten 120 solicitudes por minuto. Al superarlas, la API
y el MCP responden `429` con `Retry-After`. Lo controla el binding `CONNECTED_APP_RATE_LIMITER` de
`wrangler.jsonc`, que cuenta por separado en cada centro de datos de Cloudflare. Sin el binding, no hay
límite para ellas.

El Worker rechaza con `413` cualquier solicitud de más de 16 MB antes de leerla completa. Estos
límites no reemplazan las reglas de Cloudflare contra tráfico anónimo masivo, que se configuran en la
zona del dominio.

## Ayudar a alguien que no puede ingresar

Si alguien olvidó su contraseña, no verificó su correo y no tiene otra sesión abierta, quien mantiene
la instalación puede marcar el correo como verificado.

1. Confirma la identidad de la persona por otro medio, como una llamada. Quien controle ese correo
   podrá entrar a la cuenta.
2. Revisa que el correo registrado sea suyo:

   ```bash
   pnpm web exec wrangler d1 execute expenses-db --remote --command \
     "SELECT username, email, verified_email, disabled_at FROM app_users WHERE username = 'usuario'"
   ```

3. Si el correo está vacío o no coincide, detente. Usa el nombre de usuario y la dirección que
   acabas de confirmar para que una modificación posterior del correo deje la operación sin efecto.

   ```bash
   pnpm web exec wrangler d1 execute expenses-db --remote --command \
     "UPDATE app_users
      SET verified_email = email, email_verified_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE username = 'usuario' AND email = 'correo-confirmado@example.org' AND disabled_at IS NULL"
   ```

4. Comprueba que se actualizó una sola cuenta. Pídele que use **¿Olvidaste tu contraseña?** en la
   pantalla de ingreso.
