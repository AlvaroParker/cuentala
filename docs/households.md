# Gastos compartidos en Cuentala

## Casas y roles

Una instalación puede alojar varias casas. Cada cuenta participa en una o más, con un rol propio en
cada una:

- **Administrador**: registra, paga y debe gastos como cualquier integrante. Además, administra las
  personas, las invitaciones, los roles, las categorías y los datos de la casa.
- **Integrante**: registra, paga y debe gastos, y gestiona sus propios reembolsos.

Al crear un gasto, quien lo registra puede indicar qué partes ya se pagaron. El historial identifica
a quien registró el gasto. Después, solo quien debe una parte puede marcarla como pagada, adjuntar
su comprobante o volver a dejarla pendiente. Ser administrador no permite actuar en nombre de otra
persona.

El [estado de cuenta mensual](monthly-statements.md) separa los gastos del mes de los
pagos enviados y recibidos. Puedes seguir cada saldo hasta los gastos, pagos y correcciones
que lo explican.

## Registrar y corregir gastos

Al registrar una compra, elige quiénes participan y cómo se reparte el monto. Si anotas los productos
de la boleta, puedes [comparar sus precios por comercio](grocery-lines.md#product-history) en
**Gastos → Productos**.

Si falta algún dato, guarda el gasto como borrador y termínalo después en **Gastos → Borradores**.
Un borrador no cambia saldos, pagos ni historial hasta que lo publicas. Al principio solo lo ve quien
lo creó. Si lo comparte, cualquier integrante de la casa puede verlo, editarlo y publicarlo.
[Detalles técnicos](expense-drafts.md)

Un administrador puede configurar [divisiones guardadas](split-presets.md) en Ajustes.
Cualquier integrante puede revisar y aplicar una división. El gasto o borrador conserva los
montos que guardaste aunque después cambie la división.

Cualquier integrante puede corregir un gasto dividido en partes iguales o con montos específicos.
Solo un administrador puede recalcular una cuenta abierta desde la aplicación. Antes de guardar una
corrección que mueve dinero, o de eliminar un gasto, Cuentala muestra las partes y los saldos de las
personas afectadas, antes y después. Si la corrección toca partes con pagos registrados, también
indica qué montos dejan de cubrirlas. Las transferencias y sus comprobantes se conservan en el
[historial de pagos](transfer-ledger.md). Cuentala no mueve dinero. Si alguien cambia el gasto
mientras lo revisas, no se guarda nada y la revisión se actualiza.

Al agregar un gasto o publicar un borrador, Cuentala avisa si se parece a uno ya registrado y explica
por qué. Puedes registrarlo igual si la compra se repitió a propósito.
[Detalles técnicos](expense-review.md)

Cada gasto tiene un **Historial** con quién lo cambió, cuándo y los valores anteriores y nuevos. En
**Gastos eliminados**, cualquier integrante puede revisar qué deudas y pagos volverían a contar al
restaurar un gasto en pesos. Si alguien que figura en el gasto sale de la casa o vuelve a entrar
antes de confirmar, Cuentala pide otra revisión.

Al eliminar un gasto con pagos, elige si quieres guardar lo pagado como **saldo a favor** o
anular ese monto. El saldo aparece en el resumen y se descuenta automáticamente de próximas
deudas con quien recibió el pago. Si restauras el gasto, solo vuelve a contar lo que quede
de ese saldo. Un monto anulado vuelve a estar pendiente. Los demás gastos no cambian.

## Pagos y acuerdos

Si transferiste un monto que no cubre toda la deuda, usa **Registrar otro monto** en el resumen.
Indica cuánto y qué día transferiste, y Cuentala te muestra qué gastos paga antes de guardar. En
**Pagos** ves **Todos**, **Enviados** y **Recibidos**. Anula un pago completo solo si nunca se hizo.

En **Resumen → Simplificar deudas** puedes simular cómo saldar las cuentas de la casa. Por ejemplo,
si Ana le debe $30.000 a Beto y Beto le debe $30.000 a Caro, un solo pago de Ana a Caro podría
cubrir ambas deudas si los tres estuvieran de acuerdo. Abre el detalle para revisar los gastos
originales. El cálculo usa lo que queda por pagar, sin volver a descontar abonos ni usar el saldo
a favor reservado para gastos futuros.

La simulación no cambia los saldos. Si las deudas forman un círculo, cada persona puede
proponer una compensación y el resto debe aceptarla para que se aplique. Los pagos a una
persona distinta del acreedor original siguen siendo solo una simulación.
Si hay deudas en otra moneda, personas sin acceso activo o diferencias entre las personas del
reparto y las de los pagos, revisa las deudas originales antes de intentar simplificarlas.

En esa misma pantalla, **Tus acuerdos** permite consultar las compensaciones en las que participaste.
Una compensación reduce por igual las deudas de un grupo, sin transferir dinero. Aparece por separado
en los estados de cuenta, el historial y las exportaciones. Consulta la [guía de acuerdos](settlements.md)
antes de actualizar una instalación con datos.

## Acceso a la casa

Una casa activa siempre conserva al menos una persona administradora. Si alguien sale de una casa,
sus gastos y pagos anteriores se conservan, deja de aparecer en gastos nuevos y sus otras casas no
cambian. Desde **Tus casas** puede revisar, acordar y pagar [lo que le quedó
pendiente](departures.md), sin volver a ver el resto de la casa. Quien participa en varias casas
elige ahí con cuál trabajar.

Por defecto, las personas nuevas solo entran con una invitación a una casa existente. Para que alguien
sin cuenta cree su propia casa, configura `vars.REGISTRATION_MODE`. Con `invite_only`, necesita un
enlace que emites desde la terminal. Con `public`, cualquiera puede registrarse.
[Guía de registro](household-registration.md)

## Presupuestos

En **Casa → Presupuestos**, fija límites mensuales por categoría y consulta el consumo y el
cierre estimado. Tus límites personales son privados. Quienes administran la casa pueden
ajustar los límites compartidos. [Cómo se calcula la proyección](monthly-budgets.md)

## Exportar movimientos

En **Ajustes → Exportar datos** puedes descargar un ZIP con tus movimientos de la casa seleccionada.
Quien administra esa casa puede elegir la copia de toda la casa. Los adjuntos son opcionales.
La copia personal incluye los gastos en que participaste antes de una corrección y los nombres
que permiten interpretar tus movimientos. Conserva el reparto de cada gasto y solo muestra los
pagos donde enviaste o recibiste el dinero. La copia de la casa incluye todos los movimientos
y la lista completa de integrantes con sus fechas de ingreso y salida.

Abre `resumen.csv` para revisar los saldos en pesos chilenos. La copia incluye las planillas en
UTF-8, con punto y coma como separador, y los datos originales en `datos.json`. Los gastos eliminados
aparecen en el historial y quedan fuera de los saldos. El resumen ya considera los reembolsos, así
que sumarles las transferencias por separado duplicaría esos montos. Si hay gastos históricos en
otra moneda, la descarga se detiene para evitar que sus montos se sumen como pesos chilenos.

En `transferencias.csv` puedes consultar los pagos y sus anulaciones. En `aplicaciones.csv` puedes
seguir cada monto, incluido el que quedó a favor, se anuló o se archivó al eliminar un gasto.
[Historial de pagos](transfer-ledger.md)

`salidas.csv` y las planillas que empiezan con `salida_` documentan quién dejó la casa, las últimas
cuentas que se acordaron y los estados finales. No se suman a los saldos.
[Salidas](departures.md#en-la-exportación)

`presupuestos.csv` contiene los límites mensuales por categoría. La copia personal incluye solo los
tuyos y la copia de la casa solo los compartidos.

`comprobantes.csv` conserva el historial de los archivos, incluidos los reemplazados. Solo las
dos partes ven los comprobantes adjuntos directamente a su transferencia, incluso en la copia de
la casa. Ninguna copia descarga archivos vinculados únicamente a gastos eliminados. Si pediste los
archivos, revisa `adjuntos.csv` para relacionarlos con sus gastos y pagos. Si falta alguno, el ZIP
incluye `ADJUNTOS_FALTANTES.txt`. Guarda la copia en un lugar privado.

## Conectar un asistente por MCP

Añade `https://gastos.example.com/mcp` con el dominio de tu instalación en un cliente compatible
con Streamable HTTP y OAuth. Inicia sesión, elige la casa a la que tendrá acceso y concede los
permisos solicitados. La conexión queda ligada a esa casa aunque después cambies de casa en el
navegador. Puedes revocarla en **Ajustes → Asistentes de IA**.

El asistente también puede preparar borradores para que los revises en Cuentala antes de publicarlos.
Como incluye tus borradores privados, requiere un permiso aparte. Si ya tenías una conexión, vuelve a
conectar la aplicación y acéptalo.

[Guía de MCP](mcp-quickstart.md)

Para un asistente que solo maneje boletas, registra y autoriza la aplicación con `bills:read`, para
que vea qué cuentas faltan, y `bills:observe`, para que envíe avisos. Cada permiso se aprueba por
separado. Ninguno permite ver o cambiar gastos, pagos o reembolsos. En **Casa → Cuentas del mes** puedes revisar cada aviso, elegir la cuenta y el
mes o descartarlo. Cuentala funciona sin conectar un asistente.
[Avisos y revisión de cuentas](household-bills.md)

Otros tres permisos opcionales solo permiten consultar. También se aprueban por separado, y las
conexiones que ya tenías no los reciben:

- `reimbursements:preview` calcula qué gastos cubriría un pago tuyo y cuánto quedarías debiendo.
- `settlements:read` explica las deudas de la casa y cómo podrían simplificarlas. Los acuerdos se
  proponen y aceptan solo en Cuentala.
- `statements:read` muestra tu estado de cuenta de un mes, nunca el de otra persona.

[Detalle de las herramientas](mcp-tools.md#upgrade-to-250)
