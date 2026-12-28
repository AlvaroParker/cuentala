# Despliegue en Cloudflare

Necesitas una cuenta de Cloudflare con Workers, D1 y R2 habilitados, Node.js 24 y pnpm 11. Workers
ejecuta la aplicación Next.js mediante OpenNext, D1 guarda los datos del hogar y un bucket privado de
R2 guarda los comprobantes. Resend es opcional. Envía avisos cuando se registra un gasto y los enlaces
para verificar el correo y recuperar la contraseña. También envía el
[resumen diario](household-notifications.md) a quienes lo activan en **Ajustes**.

## 1. Crea los recursos

Clona el repositorio y ejecuta estos comandos desde su raíz. Si ya tienes la base o el bucket, puedes
usar los recursos existentes de tu instalación.

```bash
pnpm install --frozen-lockfile
pnpm web exec wrangler login
pnpm web exec wrangler d1 create expenses-db --update-config=false
pnpm web exec wrangler r2 bucket create expenses-receipts --update-config=false
```

## 2. Configura el Worker

Edita [`apps/web/wrangler.jsonc`](../apps/web/wrangler.jsonc) para tu cuenta.

- En **D1**, sustituye `database_id` por el ID que devolvió Wrangler. Conserva `DB` como nombre del
  binding y `migrations` como directorio de migraciones. Usa `expenses-db` como nombre de la base
  para ejecutar los comandos de esta guía tal como están escritos.
- En **R2**, usa el nombre de tu bucket en `bucket_name` y conserva el binding `RECEIPTS`. Mantén el
  bucket privado. Puedes eliminar `preview_bucket_name` si no utilizas un bucket de pruebas separado.
- Para la **URL pública**, reemplaza el dominio en `routes` por un subdominio de una zona de tu
  cuenta. Para usar `workers.dev`, elimina `routes`, activa `workers_dev` y habilita tu subdominio
  `workers.dev` en Cloudflare. Pon la URL base HTTPS, sin barra final, en `vars.APP_BASE_URL`.
- Si cambias el **nombre del Worker** en `name`, usa el mismo valor en `service` del binding
  `WORKER_SELF_REFERENCE`.
- Conserva [`custom-worker.ts`](../apps/web/custom-worker.ts) como punto de entrada. Entrega las
  exportaciones y gestiona los dos horarios de `triggers.crons`. El de las 04:17 UTC limpia
  registros de acceso y OAuth, y borra los archivos de las cuentas eliminadas. El del minuto 2 de cada hora comprueba los avisos pendientes
  según la hora de Santiago y debe coincidir con
  [`NOTIFICATION_CRON`](../apps/web/src/lib/const/notifications.ts).
- Para activar el **correo**, verifica tu dominio en Resend y configura `vars.RESEND_FROM_EMAIL`. Si
  prescindes del correo, elimina `RESEND_API_KEY` de `secrets.required`. Sin correo, nadie podrá
  recuperar una contraseña olvidada.
- Para cambiar **cuánto duran las sesiones**, ajusta `SESSION_IDLE_HOURS` o `SESSION_REMEMBERED_DAYS`
  en `vars`. Consulta [Acceso a la cuenta](account-access.md).

### Si cambia el dominio

Actualiza la ruta de Cloudflare en `routes` y el origen HTTPS en `vars.APP_BASE_URL`. Verifica el
nuevo dominio de envío en Resend, actualiza `vars.RESEND_FROM_EMAIL` y vuelve a publicar. Redirige
las visitas web del dominio anterior al nuevo conservando la ruta y la consulta. Cada persona
deberá iniciar sesión otra vez. Vuelve a conectar los asistentes de IA con la nueva URL de
`/mcp` porque tanto el recurso como los tokens de OAuth están vinculados al origen anterior.

## 3. Aplica las migraciones y publica

Si la base ya tiene datos, revisa [Actualizaciones](#actualizaciones) antes de ejecutar los comandos.
En una instalación nueva puedes aplicar todas las migraciones juntas.

Genera una clave con `pnpm auth:secret` y guarda la línea `AUTH_SECRET=...` en
`apps/web/.env.deploy`. Si usas Resend, añade `RESEND_API_KEY=...`. Mantén el archivo fuera de Git.
Los comandos del workspace delegan en `apps/web`, donde se resuelve la ruta de los secretos.

```bash
pnpm cf:build
pnpm db:migrate:remote
pnpm run deploy:cf --secrets-file=.env.deploy
```

En una instalación nueva, abre `/setup` en tu dominio en cuanto termine el despliegue. La primera
persona que complete el formulario crea la primera casa y la administra. Invita a las demás desde
**Ajustes → Personas y accesos**. La configuración del repositorio usa `REGISTRATION_MODE=private`.
Consulta la [guía de registro](household-registration.md) para permitir que otras personas creen
sus propias casas.

## Actualizaciones

Desde la raíz del workspace, revisa qué migraciones faltan antes de publicar.

```bash
pnpm web exec wrangler d1 migrations list expenses-db --remote
```

`pnpm db:migrate:remote` aplica **todas** las migraciones pendientes de la revisión que ejecutas.
Si tu instalación atraviesa alguno de estos cambios, sigue el orden indicado. En las revisiones
anteriores al workspace, `wrangler.jsonc`, `migrations/` y `.env.deploy` están en la raíz.
Usa siempre el dominio, la base, el bucket y los secretos de tu instalación.

- **Casas y retiro de Telegram (`0023` y `0024`).** Detén el bot y deja terminar las tareas pendientes
  si usabas Telegram. Antes de retirar las columnas, publica `0601705b`. Si aún no aplicaste
  `0023`, sigue la [migración de cuentas](household-memberships-rollout.md). Comprueba que todo
  el tráfico llegue a ese Worker y que **Ajustes** abra correctamente. Guarda un marcador de
  Time Travel de D1. Después de `0024` los Workers que requieren esas columnas ya no funcionan.
- **Sesiones (`0026`).** Avisa que habrá que [volver a iniciar sesión y verificar el correo](account-access.md).
- **Transferencias (`0029` y `0030`).** Antes de aplicar `0030`, publica y verifica `ca43a360` con las
  migraciones hasta `0029`. Conserva un marcador de D1 y sigue la
  [guía de migración y recuperación](transfer-ledger.md#actualizar-una-instalación).
  Esa guía indica cómo aplicar solo `0030` y comprobar los saldos antes de continuar.
- **Acuerdos y salidas (`0032` a `0034`).** Revisa los límites para volver a una versión anterior
  si ya hay [compensaciones o pagos por acuerdo](settlements.md#actualizar-la-instalación)
  o [salidas registradas](departures.md#actualizar-una-instalación).
- **Cuentas, avisos y presupuestos (`0035` a `0038`).** Consulta las notas de
  [boletas](household-bills.md#límites-de-acceso-y-despliegue),
  [avisos por correo](household-notifications.md#despliegue) y [presupuestos](monthly-budgets.md).
- **Límites y eliminación de cuentas (`0039` y `0040`).** Solo agregan tablas y columnas, y rehacen un
  contador y los triggers que impiden borrar acuerdos y salidas. La versión anterior sigue funcionando y
  trata una [cuenta eliminada](account-deletion.md) como deshabilitada.

De vuelta en la revisión actual, instala las dependencias del workspace y compila antes de modificar
D1. Si el Worker ya tiene sus secretos, no necesitas volver a enviarlos.

```bash
pnpm install --frozen-lockfile
pnpm cf:build
pnpm db:migrate:remote
pnpm run deploy:cf
```

Si necesitas volver atrás, elige una versión que admita **todos** los datos ya registrados. Por
ejemplo, las versiones anteriores a `a41b2700` tratan los cargos de despacho o propina como productos
y pueden aplicarles descuentos al editar un gasto. Una versión que entiende esos cargos aún puede
desconocer los acuerdos posteriores.

## Despliegue desde Git

Si Cloudflare publica la aplicación desde el repositorio con Workers Builds, usa `apps/web` como
**directorio raíz** del Worker. Los comandos de compilación y despliegue se ejecutan desde ahí.

## Portada

[`apps/landing`](../apps/landing) es la portada pública. Se exporta como archivos estáticos y se publica en
su propio Worker, `cuentala-landing`, sin D1, R2 ni autenticación. Define las direcciones antes de compilar.
Los valores predeterminados y las opciones están en
[`apps/landing/.env.example`](../apps/landing/.env.example).

```bash
NEXT_PUBLIC_SITE_URL=https://example.com NEXT_PUBLIC_APP_URL=https://gastos.example.com \
  pnpm landing run deploy
```

La portada se publica en `cuentala.cl`. Para usar otro dominio, cambia `routes` en
[`apps/landing/wrangler.jsonc`](../apps/landing/wrangler.jsonc) y define `NEXT_PUBLIC_SITE_URL` antes de
compilar. En Workers Builds, usa `apps/landing` como directorio raíz, `pnpm build` para compilar y
`pnpm exec wrangler deploy` para publicar. La portada no ofrece registrarse mientras
`NEXT_PUBLIC_REGISTER_URL` esté vacío.

También publica `/privacidad`, `/terminos` y `/soporte`, que la app enlaza mediante `PUBLIC_SITE_URL`. Son
borradores hasta que completes los datos de quien opera el servicio. Publica la portada antes que la
app para que esos enlaces existan. Consulta [la preparación para el público](public-readiness.md). En
otra instalación, define `PUBLIC_SITE_URL` con tu propio sitio o déjala vacía para no mostrar enlaces.
