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

Si ya tienes una instalación con vinculación de Telegram, **antes de aplicar `0024`** detén la
recepción de mensajes del bot y deja que se procesen las tareas pendientes. Publica primero la
revisión `0601705` con las migraciones hasta `0023`. Si vienes de una versión sin casas, sigue la
[nota de despliegue](household-memberships-rollout.md) desde esa revisión. Comprueba que todo
el tráfico llegue al nuevo Worker y que **Ajustes** abra correctamente. Guarda un marcador de
Time Travel de D1 y continúa con la versión actual. Después de `0024`, no vuelvas a publicar un
Worker anterior a `0601705` porque necesita las columnas retiradas. En instalaciones nuevas puedes
aplicar todas las migraciones de una vez.

Si ya tienes datos, anota otro marcador **antes de aplicar `0030`** y lee
[qué se pierde al restaurarlo](transfer-ledger.md#actualizar-una-instalación).

Ejecuta `pnpm auth:secret` y guarda la línea `AUTH_SECRET=...` que genera en un archivo
`apps/web/.env.deploy`. Si usas Resend, añade una segunda línea `RESEND_API_KEY=...`. Mantén ese
archivo fuera de Git.

```bash
pnpm db:migrate:remote
pnpm run deploy --secrets-file=.env.deploy
```

En una instalación nueva, abre `/setup` en tu URL pública apenas termine el despliegue. Ahí creas tu
cuenta y tu primera casa. Esa cuenta administra la casa y participa en sus gastos como cualquier
integrante. Desde **Ajustes → Personas y accesos**, comparte un enlace de invitación con cada
integrante. El enlace define si entra como **miembro** o **administrador**, y cada persona elige su
propia contraseña.

En despliegues posteriores, vuelve a aplicar las migraciones con `pnpm db:migrate:remote` antes de
ejecutar `pnpm run deploy`. Usa `pnpm run`: `pnpm deploy` es otro comando de pnpm. El Worker conserva los secretos ya configurados. Si actualizas una
instalación creada antes de las casas, lee primero la
[nota de despliegue](household-memberships-rollout.md). Si la actualización incluye la migración
`0026`, todas las personas deberán ingresar de nuevo. Para recuperar su contraseña por correo,
primero tendrán que verificar la dirección en Ajustes. Lee
[Acceso a la cuenta](account-access.md) antes de publicar.

Si ya hay gastos o borradores con cargos como despacho o propina, usa el Worker de
`a41b2700` o uno posterior para volver a una versión anterior. Las versiones previas
tratan los cargos como productos. Al editar incluso la descripción de un gasto pueden
aplicarles parte del descuento global y cambiar cuánto debe cada persona.

La migración `0029` permite distinguir el reparto original de una transferencia de sus aplicaciones
posteriores. Los registros existentes conservan sus importes y quedan con `applied_at` en `NULL`.
Antes de aplicar `0030`, despliega y verifica el Worker de `ca43a360` o uno posterior compatible
con `0029`. Es la versión más antigua a la que puedes volver. Protege los comprobantes privados
en MCP y en las copias de la casa, y rechaza las confirmaciones que no puede verificar.
Las versiones anteriores pueden registrar otro pago al intentar reutilizar dinero ya enviado.
Si vuelves a esta versión, recarga las pestañas abiertas y actualiza las herramientas de tu
asistente con `tools/list`. Para recuperar un pago, conserva la misma clave y los mismos datos.
Espera a que se publique de nuevo la versión actual para consultar fechas, anulaciones y
comprobantes anteriores. Consulta la [guía de recuperación](transfer-ledger.md#migrar-y-publicar).

Desde `0030`, Cuentala conserva los comprobantes de pago reemplazados.
Consulta [cómo actualizar y comprobar el registro de
transferencias](transfer-ledger.md#actualizar-una-instalación).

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
