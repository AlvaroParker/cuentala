# Contribuir a Cuentala

## Estructura

El repositorio es un workspace de pnpm. La aplicación y la portada se compilan y despliegan por separado.

| Carpeta          | Contenido                                                             |
| ---------------- | --------------------------------------------------------------------- |
| `apps/web`       | La aplicación, con D1, R2 y autenticación                             |
| `apps/landing`   | La portada pública, exportada como archivos estáticos                 |
| `packages/ui`    | Los componentes de presentación que usan ambas                        |
| `packages/brand` | Colores, tipografía, logos, ilustraciones y la tarjeta para compartir |

Ejecuta los comandos desde la raíz. `pnpm dev`, `pnpm build` y los demás sin prefijo corresponden a la
aplicación. Usa `pnpm web …` o `pnpm landing …` para un comando de un proyecto específico. Las versiones
que comparten varios proyectos están en `catalog`, dentro de `pnpm-workspace.yaml`.

Si ya tenías el repositorio antes de esta estructura, mueve a `apps/web` tus archivos locales
`.dev.vars`, `.env.local`, `.env.development.local` y `.env.deploy`, y la carpeta `.wrangler` con tus
datos de desarrollo.

## Desarrollo local

Usa Node.js 24 y pnpm 11. Wrangler simula D1 y R2 en tu equipo, sin una cuenta de Cloudflare.

```bash
pnpm install --frozen-lockfile
cp apps/web/.dev.vars.example apps/web/.dev.vars
pnpm auth:secret
```

Guarda la línea `AUTH_SECRET=...` generada en `apps/web/.env.local` para Next.js. Copia la misma línea
en `apps/web/.dev.vars`, reemplazando la línea vacía, para el entorno local de Workers. Puedes dejar
`RESEND_API_KEY` vacío para omitir el envío de correos.

```bash
pnpm db:migrate:local
pnpm dev
```

Abre `http://localhost:3000/setup` para crear tu cuenta y la primera casa, que administrarás. Crea
otras cuentas con enlaces de invitación desde **Ajustes → Administrar usuarios** para probar los
flujos de gastos. Para probar varias casas, crea otra desde **Tus casas**. Para probar la compilación
en un entorno local de Workers, usa `pnpm preview`.

### Portada

```bash
pnpm landing dev
```

Abre `http://localhost:3001`. No necesita base de datos ni secretos. Para que los enlaces lleven a tu
aplicación local, copia `apps/landing/.env.example` a `apps/landing/.env.local` y cambia
`NEXT_PUBLIC_APP_URL`. Las personas y los montos de la portada son inventados. No uses datos de una casa real.

## Comprobaciones

Antes de abrir un pull request, ejecuta `pnpm format:check`, `pnpm lint` y `pnpm typecheck`.
Elige las pruebas que cubren el comportamiento que cambiaste.

| Comando                      | Qué comprueba                                       |
| ---------------------------- | --------------------------------------------------- |
| `pnpm test`                  | Lógica y componentes con Vitest                     |
| `pnpm test:integration`      | Integraciones con D1 y R2 mediante Miniflare        |
| `pnpm test:e2e`              | Flujos de navegador en escritorio y móvil           |
| `pnpm test:e2e:bootstrap`    | Configuración inicial y creación de la primera casa |
| `pnpm test:e2e:registration` | Creación de casas sin cuenta, en modo `public`      |
| `pnpm build`                 | Compilación de producción de Next.js                |
| `pnpm cf:build`              | Compilación para Cloudflare Workers                 |
| `pnpm landing test:e2e`      | Compilación y navegador de la portada               |

Para las pruebas de navegador, instala Chromium con `pnpm web exec playwright install chromium` y
detén el servidor local. Playwright inicia el servidor en `127.0.0.1` con sus propias variables y
reinicia solo la base D1 y el bucket R2 de `apps/web/.wrangler/e2e`. Las pruebas no usan tu `.dev.vars` ni
modifican los datos de desarrollo de `.wrangler/state`.

## Enviar cambios

1. Abre un issue para proponer un cambio grande o reportar un error. Para un error, incluye los pasos
   para reproducirlo y el resultado esperado.
2. Trabaja en una rama desde `main` y mantén el cambio enfocado. Conserva los textos de la interfaz
   en español y usa datos ficticios para las pruebas. Mantén credenciales y datos del hogar fuera de
   los commits.
3. Abre un pull request hacia `main`. Explica qué cambia, por qué y cómo lo verificaste. Si cambias la
   interfaz, incluye capturas cuando ayuden a revisar el cambio. Si cambias el esquema, agrega una
   migración numerada en `apps/web/migrations/` y comprueba que se puede aplicar a una base existente.

Para trabajar en la integración con asistentes, consulta el
[plan de MCP](specs/002-mcp-expense-integration/plan.md) y el
[contrato de herramientas](specs/002-mcp-expense-integration/contracts/mcp-tools.md).
