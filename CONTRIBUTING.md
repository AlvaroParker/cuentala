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

## Desarrollo local

Sigue los [pasos de desarrollo local](README.md#desarrollo-local) para iniciar la aplicación y crear
la primera casa. Wrangler simula D1 y R2 en tu equipo. Puedes dejar `RESEND_API_KEY` vacío para
omitir el envío de correos.

Para probar gastos compartidos, invita a otra cuenta de prueba desde **Ajustes → Personas y accesos**.
Para probar varias casas, crea otra desde **Tus casas**. Usa `pnpm preview` para probar la
compilación en un entorno local de Workers.

Para conservar los datos locales, aplica las migraciones pendientes con `pnpm db:migrate:local`.
El comando `pnpm db:reset:local` borra `apps/web/.wrangler/state`, incluidos
los datos locales de D1 y los archivos de R2.

### Portada

```bash
pnpm landing dev
```

Abre `http://localhost:3001`. No necesita base de datos ni secretos. Para que los enlaces lleven a tu
aplicación local, copia `apps/landing/.env.example` a `apps/landing/.env.local` y cambia
`NEXT_PUBLIC_APP_URL`. Las personas y los montos de la portada son inventados. No uses datos de una casa real.

## Comprobaciones

Antes de abrir un pull request, ejecuta `pnpm format:check`, `pnpm lint` y `pnpm typecheck`.
El servidor de desarrollo, la compilación y `pnpm typecheck` generan los tipos de Cloudflare
a partir de `apps/web/wrangler.jsonc`. Para generarlos solo para el editor, usa `pnpm cf-typegen`.
Elige las pruebas que cubren el comportamiento que cambiaste.

| Comando                      | Qué comprueba                                       |
| ---------------------------- | --------------------------------------------------- |
| `pnpm test`                  | Lógica y componentes con Vitest                     |
| `pnpm test:integration`      | Integraciones con D1 y R2 mediante Miniflare        |
| `pnpm test:e2e`              | Flujos de navegador en escritorio y móvil           |
| `pnpm test:e2e:bootstrap`    | Configuración inicial y creación de la primera casa |
| `pnpm test:e2e:registration` | Creación de casas sin cuenta, en modo `public`      |
| `pnpm build`                 | Compilación de producción de Next.js                |
| `pnpm cf:build`              | Compilación de Next.js y empaquetado para Workers   |
| `pnpm landing test:e2e`      | Compilación y navegador de la portada               |

Para las pruebas de navegador, instala Chromium con `pnpm web exec playwright install --only-shell chromium`.
Detén el servidor de desarrollo antes de ejecutar las pruebas de la aplicación. Por defecto, Playwright
inicia Next.js en `127.0.0.1:3000` y recrea `apps/web/.wrangler/e2e`. La portada sirve su exportación
estática con Wrangler en `127.0.0.1:3100`. Puedes cambiar el puerto con `E2E_PORT`.

Para probar la compilación de producción como en CI, necesitas OpenSSL. Vuelve a compilar después
de cambiar la aplicación. Puedes usar el mismo modo para `test:e2e:bootstrap` y `test:e2e:registration`.

```bash
pnpm build
E2E_PRODUCTION=1 pnpm test:e2e
```

En este modo, cada servidor usa HTTPS con un certificado temporal y recrea sus propios datos
de D1 y R2 en `apps/web/.wrangler/e2e-<puerto>`. CI ejecuta escritorio y móvil en paralelo con
puertos y directorios de resultados distintos. En ambos modos, el correo se captura en un archivo
temporal y se conservan los datos locales de `.wrangler/state`.

## Referencias

- [Componentes de la aplicación y de la portada](docs/componentes.md)
- [API REST](docs/openapi.yaml) y [registro de transferencias](docs/transfer-ledger.md)
- [Pruebas de MCP](docs/mcp-quickstart.md), [OAuth](docs/oauth.md) y [herramientas](docs/mcp-tools.md)
- [Despliegue y migraciones](docs/deployment.md)

## Enviar cambios

1. Abre un issue para proponer un cambio grande o reportar un error. Para un error, incluye los pasos
   para reproducirlo y el resultado esperado.
2. Trabaja en una rama desde `main` y mantén el cambio enfocado. Conserva los textos de la interfaz
   en español y usa datos ficticios para las pruebas. Mantén credenciales y datos del hogar fuera de
   los commits.
3. Abre un pull request hacia `main`. Explica qué cambia, por qué y cómo lo verificaste. Si cambias la
   interfaz, incluye capturas cuando ayuden a revisar el cambio. Si cambias el esquema, agrega una
   migración numerada en `apps/web/migrations/` y comprueba que se puede aplicar a una base existente.
