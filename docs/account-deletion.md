# Eliminar una cuenta

Cada persona elimina su propia cuenta en **Ajustes → Tu cuenta → Eliminar tu cuenta**, con su
contraseña actual. No hay plazo de espera ni forma de deshacerlo desde la aplicación. El código está en
[`account-deletion.ts`](../apps/web/src/lib/db/account-deletion.ts).

## Qué se borra y qué se mantiene

Siempre se borran:

- El nombre, el usuario, el correo y la contraseña.
- Los datos bancarios, los borradores privados con su archivo, aunque ya se hayan publicado como gasto,
  y los presupuestos personales.
- Las sesiones, los enlaces enviados por correo, las preferencias de avisos y sus envíos.
- Los permisos y tokens de las aplicaciones conectadas. Si una aplicación envió una boleta, queda solo
  el registro del permiso, ya revocado.

Lo demás depende de cada casa en la que la persona está o estuvo.

| Situación                                                | Resultado                                                                       |
| -------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Nadie más tiene una cuenta en la casa                    | Se borra la casa completa, con sus gastos, pagos, historial y archivos          |
| Otra persona tiene una cuenta, aunque ya no viva en ella | Se mantienen los registros compartidos. El nombre pasa a ser «Cuenta eliminada» |

Los gastos y los pagos compartidos también son los registros de las demás personas. Por eso no
desaparecen, y los saldos no cambian. Pueden conservar datos de quien se fue:

- Los comprobantes que subió a gastos o transferencias de esa casa.
- Los estados finales ya guardados, que son copias con los nombres de ese momento.
- Los textos que alguien escribió, como la descripción de un gasto. También la descripción de los
  cobros de salida acordados antes de `0040`, que nombraba a quien se fue.

Los acuerdos de deudas que firmó quedan firmes, porque deshacerlos necesita su respuesta. Tampoco se
pueden corregir ni eliminar los gastos que dependen de ellos.

Una cuenta deshabilitada por quien opera el sitio todavía cuenta como una cuenta en la casa. Si las
demás personas eliminan las suyas, los registros se mantienen hasta que esa cuenta se vuelva a
habilitar y se elimine.

La fila de `app_users` se mantiene vacía, con `deleted_at`, porque esos registros todavía la citan. Así
tampoco se vuelve a abrir `/setup`. El usuario y el correo quedan libres para otra cuenta.

## Cuándo se rechaza

- La persona es la única que administra una casa donde hay otras personas activas. Primero debe
  asignar ese rol a alguien más.
- Tiene por responder un pago desviado en **Simplificar deudas** de una casa que continúa. Nadie más
  puede decir qué pasó con ese dinero, y sin su respuesta las demás no pueden corregir esos gastos.

- Cambió lo que pasaría con alguna casa desde que se abrió la página, por ejemplo porque otra persona
  eliminó su cuenta y ahora la casa se borraría completa. La pantalla se actualiza para volver a leerlo.

Tener deudas pendientes no lo impide. La pantalla avisa que eliminar la cuenta no paga ni cobra nada.

## Archivos

La misma transacción que borra los registros anota sus archivos en `file_deletions`. Se eliminan de R2
al terminar la solicitud. Si algo falla, el mantenimiento diario lo vuelve a intentar.

## Copias que no controla la aplicación

- **D1 Time Travel** permite restaurar la base a un momento anterior dentro del
  [plazo de tu plan](https://developers.cloudflare.com/d1/reference/time-travel/). Si restauras la base
  después de una eliminación, vuelve a eliminar esa cuenta.
- **Resend** guarda los correos enviados según su propia política.
- Un asistente conectado puede conservar lo que ya leyó. Desconectarlo no borra esas conversaciones.

## Si agregas una tabla

`account-deletion.test.ts` llena todas las tablas que guardan datos de una casa y comprueba que no
quede nada. Si agregas una tabla, la prueba falla hasta que incluyas sus datos y la borres también. Los
triggers que impiden borrar acuerdos y salidas solo ceden ante las casas anotadas en
`household_erasures`, que queda vacía al terminar cada transacción.

## Solicitudes de quien no puede entrar

Si la persona perdió el acceso, primero ayúdala a [recuperarlo](account-access.md#ayudar-a-alguien-que-no-puede-ingresar)
para que elimine la cuenta por sí misma. No hay un comando para borrar cuentas ajenas.
