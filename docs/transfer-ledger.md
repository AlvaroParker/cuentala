# Registro de transferencias

Cuentala registra los pagos que las personas hacen fuera de la aplicación. Cada transferencia
indica quién pagó, quién recibió el dinero y qué deudas cubre. Una
[compensación sin transferencia](settlements.md) también reduce deudas, pero no crea un pago.

## Qué se guarda

| Tabla                       | Contenido                                                                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------- |
| `reimbursements`            | Una fila por transferencia: quién pagó, a quién, cuánto y cómo se registró (`source`).              |
| `reimbursement_allocations` | Los montos que cada transferencia aplicó a cada gasto. Al liberarse conservan la fecha y el motivo. |
| `reimbursement_proofs`      | Todos los comprobantes adjuntados, incluidos los reemplazados. Sus filas no se borran.              |

`source` indica el origen: `exact` para un monto exacto, `mark` al marcar una parte como pagada,
`bulk` al pagar una revisión completa e `initial` para una parte que ya estaba pagada al crear el
gasto. Un pago completo es una sola transferencia aunque cubra muchos gastos.
Los pagos nuevos confirmados por acuerdo también usan `exact`. La relación con el acuerdo se
guarda en `settlement_redirects`, sin crear una aplicación por cada tramo de la cadena.

Al crear un gasto o publicar un borrador, cada parte marcada como pagada registra una transferencia
nueva. Deja pendiente la parte que deba usar saldo a favor. Para
pagar todas tus partes pendientes con una persona, si hay dinero sin aplicar debes confirmar que
hiciste otra transferencia. Reintentar un pago ya registrado con la misma confirmación no lo duplica.

`created_at` es el momento en que se registró el pago. `paid_on` es el día en que se movió el dinero
y solo existe si alguien lo indicó. Cuentala nunca lo estima.

## Pagos al editar, eliminar y restaurar

Desde `0031`, al eliminar un gasto pagado se guarda en `payment_decisions` una decisión por
cada monto de ese gasto. El resto del pago sigue cubriendo sus gastos originales.

- **Guardar como saldo a favor** (`credit`) descuenta el monto de próximas deudas en CLP entre
  las mismas personas, en la misma dirección y casa. Al restaurar vuelve solo el saldo disponible
  que corresponde a esa eliminación. Si cambia durante la revisión, se pide confirmar otra vez.
- **Anular el monto** (`cancel`) deja esa parte fuera del saldo a favor. Al restaurar se vuelve a deber.
- `archive` conserva los pagos históricos retirados sin generar saldo. Los tres casos mantienen
  los comprobantes y el historial. Anular un pago completo sigue indicando que nunca ocurrió.

Una corrección conserva lo pagado entre las mismas personas hasta el nuevo monto de la parte.
El excedente queda a favor de quien lo pagó. No se modifica ningún otro gasto.
Si vuelves a marcar como pagada la misma
parte por el mismo monto, Cuentala reutiliza las transferencias que se liberaron al volverla a pendiente
si todo ese dinero sigue disponible. Si después o en ese mismo instante hubo una liberación manual,
una corrección del gasto o una anulación, Cuentala registra un pago nuevo. También lo hace si el monto
de una cuenta abierta se editó después de reabrirla, aunque haya vuelto al mismo valor.

Antes de cambiar el estado de una parte, la revisión muestra si se registrará una transferencia
nueva, se reutilizará dinero disponible o se liberará un monto. Si una marca completó un pago
parcial, solo se libera lo que cubrió esa marca. La revisión incluye la versión del pago y el
comprobante. Aplicar o liberar dinero y adjuntar o reemplazar un archivo cambian la versión de
esa parte. Al registrar un pago nuevo, la revisión también incluye cuánto dinero queda sin aplicar
entre estas dos personas, incluso si es cero. Al guardar se comprueba de nuevo si el dinero sigue
disponible, aunque haya cambiado sin que cambie el saldo de esta parte.

Los gastos eliminados antes de `0031` sin una decisión mantienen el comportamiento histórico
de `held_minor`. Al repetir un pago exacto, `remainingMinor` conserva el saldo original.

Si alguna de las dos personas ya dejó la casa, sigue
[Dinero que no está pagando nada](departures.md#dinero-que-no-está-pagando-nada).

## Quién puede ver los comprobantes

Solo quien pagó y quien recibió el dinero pueden abrir el comprobante adjunto a la transferencia
(`reimbursement_proofs.expense_id` nulo). El rol de administrador no da acceso adicional. El
detalle del gasto muestra enlaces a estos archivos privados solo a las dos partes mientras la
transferencia esté aplicada. Quien salió de la casa puede consultar desde su página privada
los comprobantes de las transferencias que aún aparecen en sus cuentas de salida.

Los recibos y los comprobantes de cada parte, incluidos los anteriores, siguen disponibles para
quienes integran la casa. Si una transferencia se aplica a otro gasto, el comprobante de la parte
se queda en el gasto original. Por eso `proofAttached`, en el detalle de un gasto, solo es verdadero
si hay un comprobante de la transferencia o uno adjunto a ese mismo gasto.

Después de deshacer un acuerdo de pago, se puede aplicar el dinero a otro gasto. La casa
ve cuánto se descontó y el saldo pendiente. Solo las dos personas de la transferencia
ven su identificador, su fecha y si tiene comprobante en el detalle de ese gasto.
El historial del gasto mantiene los importes de cada cambio, incluso al liberar o anular
el pago.

Aunque se elimine un gasto, las dos partes pueden consultar los comprobantes que quedaron
asociados a su transferencia en **Pagos**. La vista del gasto y MCP requieren un gasto
vigente. Las copias personales y de la casa omiten los archivos vinculados solo a gastos eliminados.

En MCP, `read_expense_file` requiere el permiso `expenses:read` para la casa autorizada. Con
`reimbursement_proof` verifica la membresía al buscar el archivo. Si no hay un comprobante de
transferencia visible, busca el último de esa transferencia adjunto al gasto solicitado. Si no
encuentra ninguno, devuelve `NOT_FOUND`.

## En la aplicación

Abre **Resumen → Ver pagos** (`/transfers`). Solo quien hizo una transferencia y quien la
recibió pueden abrirla ahí. Ser administrador no da acceso.

1. Elige **Registrar pago** y selecciona a la persona. Desde **Resumen** también puedes abrir
   el formulario junto a su nombre. Indica el monto y el día de la transferencia. Puedes pagar
   primero los gastos más antiguos o elegir los gastos y su orden.
2. La revisión muestra cuánto paga de cada gasto y cuánto sigue pendiente. Si cambian los saldos,
   las transferencias parecidas o el dinero sin aplicar, Cuentala pide revisar de nuevo antes de guardar.
3. Si se corta la conexión, vuelve a intentarlo desde el mismo formulario. No se registra dos veces.
4. Si sales del formulario con Atrás o con un enlace, al volver encuentras lo que escribiste.
   **Reintentar registro** usa los datos y el comprobante originales aunque el saldo actual sea menor
   o ya no debas nada. Solo se conservan en esa pestaña hasta que se confirma el registro, recargas
   la página, cambias de casa o cierras sesión.
5. No se puede registrar más de lo que debes. Si el monto lo supera, Cuentala muestra por cuánto y pide
   comprobarlo en el banco, sin proponer un monto menor.
6. Si el pago cubre una compra posterior a la transferencia, la revisión lo señala. La transferencia
   conserva su fecha, pero esa deuda baja desde el día de la compra.
7. **Pagos** permite ver **Todos**, **Enviados** y **Recibidos**. Desde el detalle, quien envió
   el dinero puede agregar un comprobante o elegir **Anular pago** si la transferencia nunca
   se hizo. Si el pago cubre un acuerdo vigente, primero hay que deshacerlo.

Si pagaste toda la deuda y desconoces la fecha, usa **Pago total sin fecha** en **Deudas por persona**.
Toda la casa podrá ver el comprobante que adjuntes allí. En **Registrar pago**, el comprobante
solo lo ven quienes hicieron y recibieron la transferencia.

Si ya transferiste dinero sin aplicar, ambas opciones piden confirmar que se trata de otra
transferencia. Cuando indicas una fecha, Cuentala también avisa si ya registraste el mismo
monto a la misma persona ese día.

Para recuperar un gasto, abre **Gastos → Eliminados** y revisa
qué deudas volverían a contar antes de restaurarlo. También puedes usar la herramienta MCP
`restore_expense`.

## Pagos históricos

La migración `0030` reconstruyó los pagos con los datos de cada parte pagada en ese momento.
Solo usó lo que la parte ya decía sobre quién la marcó, cuándo, por cuánto y en qué
pago completo. Esas transferencias no tienen `paid_on`, porque nadie indicó el día, y se distinguen
por `evidence`:

- `recorded`: se registró en el momento del pago.
- `reconstructed`: se reconstruyó y cubre todo lo que se sabe del pago.
- `reconstructed_unverified`: viene de un pago completo del que ya no queda todo, o que no guardó
  cuánto cubría. El monto original pudo ser mayor.

Al reintentar uno de esos pagos completos, la respuesta separa lo confirmado (`amountPaidMinor`) de
lo que Cuentala todavía conoce (`recordedMinor`). Si se confirmaron $900 y solo quedan $500, informa
ambos montos y `reconstructed_unverified`. No explica la diferencia, porque nada indica qué pasó con
ella. `recordedMinor` se divide en `appliedMinor`, `heldMinor` y `unappliedMinor`.

En la lista y el detalle, `amountMinor` representa el monto documentado. Para un pago incompleto,
`originalAmountMinor` muestra el monto confirmado si se conoce en pesos. Si es `null`, solo se
conoce el mínimo documentado. Al revisar posibles duplicados, Cuentala compara el monto confirmado
cuando se conoce. La diferencia nunca queda disponible para pagar otro gasto.

Algunas confirmaciones antiguas sumaban gastos de distintas monedas. Aunque solo sobrevivan
asignaciones en pesos, el historial puede mostrar que la misma persona pagó en otra moneda a la
misma contraparte en ese instante. En ese caso Cuentala omite el total original en pesos, conserva
el monto documentado y señala `unsupportedCurrency` al reintentar la confirmación.

Los pagos que se reabrieron o recalcularon antes de `0030` no se reconstruyen. Los montos exactos ya
tenían su transferencia. Si alguno se revirtió antes, su dinero aparece sin aplicar y sin motivo.
Si después marcaste el gasto como pagado, ambos registros pueden corresponder a la misma
transferencia. Revisa el comprobante y el historial antes de aplicar ese dinero a otra deuda.
Si el historial indica que se reabrió una parte o se reemplazó un comprobante, Cuentala pide revisar
el pago actual antes de aceptar cambios, incluso si la parte sigue teniendo el mismo identificador.

Reconstruir una transferencia no agrega eventos al historial del gasto, porque no es algo que ocurrió
al migrar. Lo que pase después sí queda: cada vez que se libere o se vuelva a aplicar, a ese gasto o
a otro, el historial guarda un evento con la fecha y la persona de ese momento. La transferencia
conserva su fecha de registro original.

Si revisas el espacio de R2, recuerda que los comprobantes reemplazados y los de pagos reabiertos
se conservan. No apliques reglas de expiración al prefijo `payment-proofs/`.

## Comprobar el registro

Esta consulta compara el monto cubierto de cada parte con sus transferencias y acuerdos vigentes.
Si todo cuadra, no devuelve filas. Investiga cualquier diferencia. Un valor positivo puede
corresponder a un pago histórico que no se pudo reconstruir. Un valor negativo indica que la
cobertura supera el monto registrado.

```bash
pnpm web exec wrangler d1 execute expenses-db --remote --command \
  "SELECT SIGN(uncovered_minor) AS sign, COUNT(*) AS shares, SUM(uncovered_minor) AS minor
   FROM expense_share_coverage WHERE uncovered_minor <> 0 GROUP BY 1"
```

## Para quien construya sobre el registro

La [API web de transferencias](openapi.yaml) exige una sesión. Consulta el
[registro y la revisión de pagos](../apps/web/src/lib/services/transfers.ts), el
[historial](../apps/web/src/lib/db/transfer-history.ts) y las
[correcciones](../apps/web/src/lib/db/transfers.ts).

- Solo quien debe el dinero puede corregir su transferencia. Desde
  [su página privada](departures.md), quien salió de la casa puede aplicar dinero disponible
  a deudas con la misma persona y anular transferencias propias que registró desde su salida.
  Si hay un pago acordado pendiente, debe aclarar si lo envió antes de registrar otro pago
  a cualquiera de los dos destinatarios.
- Si hay una deuda pendiente en otra moneda entre las dos personas, en cualquier dirección,
  Cuentala rechaza la revisión, el registro y la aplicación de dinero con `422 UNSUPPORTED_CURRENCY`,
  aunque se hayan elegido solo gastos en CLP. Los reintentos de operaciones ya confirmadas siguen
  devolviendo el resultado original.
- Una transferencia vinculada a un gasto en otra moneda queda disponible solo para consulta.
  Sus montos quedan fuera del dinero en pesos que se puede aplicar a otros gastos, también si la
  migración la reconstruyó a partir de un pago completo en dos monedas. Si se reabre su parte en
  CLP y se vuelve a marcar como pagada por el mismo monto, sigue siendo la misma transferencia.
- Para liberar una asignación, envía el saldo pendiente que se mostró. Para anular la transferencia,
  envía cada asignación activa con lo pagado y pendiente en esa parte. Si cambió otro pago del mismo
  gasto, la persona podrá revisar cuánto volverá a deber antes de continuar.
- `changed` significa que algo cambió desde la revisión y no se escribió nada. Muestra los datos
  nuevos y pide otra confirmación.
- `held` significa que un gasto eliminado retiene el dinero. Hay que restaurarlo primero.
- Repetir una operación confirmada devuelve `replayed` y no la aplica dos veces.

### Pagos por MCP

La [vista previa](mcp-tools.md#preview_reimbursement) no entrega una confirmación para
[registrar el pago](mcp-tools.md#record_reimbursement). Son permisos independientes.
Conserva la huella de reintento de cada canal. MCP identifica los comprobantes remotos por
`file_id` y la web por contenido. Cambiarla rechazaría reintentos pendientes.

### Formularios de pago

- `transfer-draft.tsx` guarda las transferencias en curso y su clave de reintento en la memoria de
  la pestaña. Cada cuenta y casa tiene su propio `TransferDraftScope`. Al cambiar de casa o de
  cuenta se descartan los borradores. Las pestañas se avisan de los cambios de sesión sin enviar
  montos, datos de la transferencia ni archivos. Si llega la respuesta después de volver al selector
  de personas, aparece un enlace al registro. No guardes los borradores en el almacenamiento del
  navegador ni en la dirección.
- Toda forma nueva de registrar un pago debe mostrar `UnappliedMoneyNotice`. **Marcar pagado** solo
  reutiliza una transferencia si la parte se reabrió, debe el mismo monto y nadie lo editó desde
  entonces. **Pago total sin fecha** crea una transferencia nueva por cada confirmación distinta.
- Envía siempre lo que la persona revisó: el `id` de la parte y cuánto debía, o cero si ya estaba
  pagada. Así Cuentala rechaza un cambio pedido sobre otra versión, también al reabrir o cambiar un
  comprobante.

## Estado de cuenta

En el [estado mensual](monthly-statements.md#correcciones-y-datos-incompletos), cuenta
cada transferencia una vez por su monto completo. Sumar sus asignaciones omitiría el dinero
sin aplicar. Los pagos sin fecha van aparte, en el mes de registro en Santiago. Las
anulaciones se conservan como antecedente sin sumarlas.

## Para quien exporte los datos

- Incluye las asignaciones liberadas y las transferencias anuladas dentro del alcance de la copia.
  La copia personal solo muestra pagos enviados o recibidos por la persona. En ambas copias,
  aplica las [reglas de acceso a los comprobantes](#quién-puede-ver-los-comprobantes).
- Identifica cada asignación por su `id`. Una transferencia puede aplicarse más de una vez al mismo
  gasto, así que el par transferencia y gasto ya no es único.
- Mantén separadas `created_at` y `paid_on`. Si `paid_on` es nula, informa que la fecha se desconoce.
- Incluye `evidence`: solo `recorded` fue registrado en el momento del pago.
- `by_mark` indica que el monto se aplicó al marcar la parte completa como pagada, y no cambia.
  `counted_as_partial` y `reuse_closed_at` solo determinan qué pasa al reabrir o volver a pagar la
  parte. No los uses para describir el origen de un pago.
- En `reimbursement_totals`, `applied_minor` ya incluye `settled_minor`, el monto aplicado por
  acuerdo. No lo sumes otra vez. Separa el dinero retenido en gastos eliminados (`held_minor`)
  del dinero sin aplicar (`unapplied_minor`). Ninguno descuenta deudas por sí solo.
- `expense_share_payment_proofs` puede tener filas con `share_id` nulo. Solo evitan que una versión
  anterior borre un archivo. Usa `reimbursement_proofs` para el historial.
- `idempotency_key` y `request_hash` son datos internos de reintento. No los exportes.
