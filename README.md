# Cuentala

Cuentala es una aplicación web para llevar los gastos compartidos de una casa en pesos chilenos
(CLP). Puedes repartir una compra en partes iguales o asignar montos distintos a cada persona.
El [estado de cuenta](docs/monthly-statements.md) muestra qué gastos y pagos explican cada saldo.

La aplicación usa Next.js y se ejecuta en Cloudflare Workers. Guarda los datos en D1 y los
comprobantes en un bucket privado de R2.

## Desarrollo local

Necesitas Node.js 24 y pnpm 11. Puedes ejecutar la aplicación sin una cuenta de Cloudflare.
Desde la raíz del repositorio, instala las dependencias y genera una clave de sesión.

```sh
pnpm install --frozen-lockfile
cp apps/web/.dev.vars.example apps/web/.dev.vars
pnpm auth:secret
```

Copia la línea `AUTH_SECRET=…` que genera el último comando en `apps/web/.env.local` y
úsala también para reemplazar la línea `AUTH_SECRET=` de `apps/web/.dev.vars`.

```sh
pnpm db:migrate:local
pnpm dev
```

Abre [localhost:3000/setup](http://localhost:3000/setup) para crear tu cuenta y tu primera casa.

## Documentación

- [Registrar gastos, revisar pagos y exportar datos](docs/households.md)
- [Desplegar o actualizar Cuentala en Cloudflare](docs/deployment.md)
- [Preparar Cuentala para el público](docs/public-readiness.md)
- [Conectar un asistente por MCP](docs/households.md#conectar-un-asistente-por-mcp)

## Contribuir

La [guía de contribución](CONTRIBUTING.md) explica cómo está organizado el repositorio,
qué pruebas ejecutar y cómo enviar cambios.

Cuentala se distribuye bajo la [licencia MIT](LICENSE).
