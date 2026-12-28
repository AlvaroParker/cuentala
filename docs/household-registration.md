# Crear casas sin tener una cuenta

La configuración de [`app.cuentala.cl`](../apps/web/wrangler.jsonc) usa `private`. Para incorporar a una persona,
quien administra la casa debe invitarla desde **Ajustes → Personas y accesos**. Al aceptar
la invitación, se comprueba que quien la envió siga administrando esa casa. Los enlaces para
crear casas que se emiten desde la terminal no habilitan el registro en este modo.

`REGISTRATION_MODE` define quién puede crear una cuenta junto con una casa propia en una instalación
que ya está configurada.

| Valor         | Quién puede crear una casa sin tener una cuenta           |
| ------------- | --------------------------------------------------------- |
| `private`     | Nadie. Es el valor por defecto.                           |
| `invite_only` | Quien tenga un enlace emitido por quien opera el sitio.   |
| `public`      | Cualquier persona desde `/register`, con enlace o sin él. |

Si falta el valor o no coincide exactamente con uno de la tabla, se usa `private`. Cada solicitud
comprueba el modo en el servidor. Al volver a `private`, los enlaces pendientes dejan de funcionar,
pero no se anulan: volverán a servir si cambias el modo antes de que venzan.

Estas formas de entrar no dependen del modo:

- `/setup` crea la primera cuenta y la primera casa de una instalación vacía.
- Los enlaces de **Ajustes → Personas y accesos** suman a alguien a una casa que ya existe, con una
  cuenta nueva o con la suya.
- Quien ya tiene una cuenta crea más casas desde **Tus casas**. No necesita una invitación ni otra
  cuenta.

La persona que crea una casa la administra, participa en sus gastos y recibe las categorías
iniciales. Quien opera el sitio no necesita una cuenta en Cuentala y no obtiene acceso a esas casas.

## Activar el registro en una instalación propia

1. Sigue la [guía de actualización](deployment.md#actualizaciones) si tienes migraciones pendientes.
   Los enlaces para crear casas requieren `0025_household_creation_invitations.sql`.
2. Cambia `vars.REGISTRATION_MODE` en [`apps/web/wrangler.jsonc`](../apps/web/wrangler.jsonc) y publica. En local,
   defínelo en `apps/web/.dev.vars` y reinicia el servidor.

Con `public`, cualquiera que conozca la URL puede crear una cuenta. Tanto en `public` como en
`invite_only`, el registro admite hasta 10 intentos por hora desde una misma dirección IP.
Después de registrarte, verifica tu correo en **Ajustes → Correo y recuperación** para poder
[recuperar la contraseña](account-access.md).

## Pedir que se acepten los términos

Con `PUBLIC_SITE_URL` y `LEGAL_VERSION` definidos, quien crea una cuenta debe aceptar los términos de uso y
la política de privacidad, ya sea para abrir una casa o al usar una invitación. La casilla parte
desmarcada. El servidor rechaza el registro con `TERMS_REQUIRED` si falta la aceptación o corresponde a
otra versión, y guarda en `app_users` la versión y la hora en que se aceptó.

`LEGAL_VERSION` es la fecha de los textos vigentes, como `2026-11-01`. Mientras esté vacía no se pide nada.
[La preparación para el público](public-readiness.md) explica cuándo definirla. Las cuentas que ya
existían conservan esos datos vacíos y `/setup` tampoco los pide.

## Emitir y anular enlaces

Los comandos usan tu acceso a Cloudflare mediante Wrangler. Siempre debes elegir la base: `--local`
para desarrollo o `--remote` para la instalación publicada.

```bash
pnpm household:invitations create --remote --url https://gastos.example.com --days 7
pnpm household:invitations list --remote
pnpm household:invitations revoke ID --remote
```

- `create` muestra el enlace una sola vez. La base guarda solo el hash SHA-256 del token, así que el
  enlace no se puede recuperar. Si se pierde, anúlalo y crea otro.
- Cada enlace crea una sola casa. Dura 7 días, o entre 1 y 30 con `--days`.
- El enlace da derecho a crear una casa a quien lo tenga. Envíalo solo a esa persona.
- `list` muestra si cada invitación está pendiente, usada, anulada o vencida.
- `revoke` anula un enlace que aún no se usa. No afecta a las casas ya creadas.

## Volver atrás

Cambia el modo a `private` y publica. Las cuentas y casas creadas se conservan. Mantén la
migración y las invitaciones existentes. Anula las que no deban reactivarse si vuelves a
habilitar el registro.
