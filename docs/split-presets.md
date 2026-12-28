# Divisiones guardadas

Desde **Ajustes → Divisiones guardadas**, un administrador puede crear, cambiar o eliminar
divisiones para su casa. Cada división combina personas con una forma de reparto. Puede tener
una sugerencia por categoría, una por comercio, una por regla recurrente y una para la casa.
Cada criterio funciona por separado. Para reasignar un criterio, quítalo primero de la división
anterior. Dos divisiones de la misma casa no pueden reservar el mismo criterio ni el mismo nombre.

Al agregar o editar un gasto o retomar un borrador, abre **Ver divisiones**. Revisa los montos y elige
**Aplicar división** para copiar las partes al formulario. Puedes corregirlas antes de guardar.
Mientras está abierto, el formulario recuerda de qué división vienen los montos y avisa si los
ajustas a mano o si ya no suman el total. Ese origen no se guarda con el gasto. Si cambias el
total, ajusta las partes o vuelve a aplicar la división. Al reemplazar el reparto,
vuelve a marcar los reembolsos iniciales que correspondan. Se conservan las confirmaciones
habituales para corregir gastos con pagos. Los gastos con reparto por producto y las cuentas
abiertas que el usuario no puede recalcular quedan fuera de este flujo.

Si alguien perdió acceso o los montos fijos superan el gasto, pide a quien administra la casa
que revise la división. En la vista previa, elige **Actualizar lista** para ver los cambios sin
perder lo escrito. Revisa el reparto antes de elegir **Aplicar división**. Si ya no existe,
puedes elegir otra división o ingresar los montos a mano.

Si aplicas una división a una cuenta abierta, el reparto pasa a montos manuales y cada
persona deja de poder ajustar su propia parte. Si desactivas una regla recurrente, puedes
seguir usando la división. Al editarla, selecciona otra regla o **Ninguna**.

Las [cuentas del mes](household-bills.md) de una regla proponen la división que la tiene como criterio.
Cada cuenta guarda una copia con la primera acción, así que cambiar o eliminar la división solo
afecta a las cuentas que nadie ha tocado.

La exportación de la casa incluye las divisiones actuales en `divisiones.csv` y en
`datos.json`. La copia personal conserva el reparto de los gastos sin incluir estas
preferencias de la casa.

## API de la aplicación

Estas rutas requieren una sesión de la casa activa.

- `GET /api/split-presets` devuelve el catálogo actualizado sin guardarlo en caché.
- `POST /api/split-presets/preview` recibe `id`, `version` y `amountMinor`. Devuelve el reparto
  sin modificar el gasto. Si la división cambió, se eliminó o ya no se puede aplicar, devuelve
  `409` con el `catalog` actual para revisar la selección sin perder lo escrito.
- `POST /api/admin/split-presets` exige el rol de administrador. Envía `action: "create"` con
  `input`, `action: "update"` con `id`, `version` e `input`, o `action: "delete"` con `id` y
  `version`. Si recibes `409`, vuelve a consultar el catálogo antes de reintentar.

## Integración

- La [escritura](../apps/web/src/lib/db/split-presets.ts) comprueba el rol de administración,
  las referencias y la versión.
- La [sugerencia](../apps/web/src/lib/split-presets.ts) prioriza la regla recurrente,
  el comercio, la categoría y la casa, en ese orden. Sin una regla explícita, usa la periodicidad
  y los filtros de las reglas del mes. Entre varias coincidencias con división gana la menor
  clave de regla en orden lexicográfico. Las comparaciones de texto conservan los acentos.
- `allocateSplitPreset(preset, amountMinor, catalog.people)` devuelve `participantIds`,
  `shareAllocations` y `splitMode: "custom"`. Rechaza personas ausentes o sin acceso.
  Los porcentajes se expresan en puntos básicos que suman 10 000. Los pesos relativos son
  enteros positivos. En montos fijos, cada valor entero está en CLP y las personas con valor
  nulo se dividen el saldo por igual. En partes iguales todos los valores son nulos.
  Los pesos sobrantes se asignan por mayor resto fraccional y, en empate, por orden de la casa.
- Con `expenses:read`, [`list_split_presets`](mcp-tools.md#list_split_presets) devuelve una
  vista previa. Copia juntos `participantIds`, `splitMode` y `shareAllocations` de su
  `allocation` en un borrador o gasto con el mismo total. Guarda las partes resultantes.
  No recalcules desde la división al reabrir o publicar un borrador.
- Si se pierde la respuesta al crear una división y falla la consulta del catálogo, usa
  **Revisar lista** para comprobar el nombre original antes de volver a guardar. Si otra
  persona eliminó la división editada, elige un nombre disponible y **Guardar como nueva división**.
