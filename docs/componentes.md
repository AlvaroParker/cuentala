# Componentes de Cuentala

Los componentes propios de la aplicación están en [apps/web/src/components](../apps/web/src/components).
Solo los que también usa la portada van en [packages/ui/src](../packages/ui/src).
Impórtalos por archivo, por ejemplo `@cuentala/ui/button`. Los colores, las fuentes, los logos
y las ilustraciones están en [packages/brand](../packages/brand).

## Pantallas

- Dentro de la casa, usa [HouseholdMain](../apps/web/src/components/layout/household-tab-sync.tsx)
  para comprobar que la cuenta y la casa de la página coinciden con las de la navegación.
  Comprueba el acceso y carga los datos en el servidor.
- Pon [Page](../packages/ui/src/page.tsx) directamente dentro de `main` o `HouseholdMain`.
  En móvil, `back` sustituye la cabecera y `task` oculta la navegación inferior. Si hay
  cambios sin guardar, compruébalos también al volver.
- Coloca [StickyActions](../apps/web/src/components/layout/sticky-actions.tsx) al final del
  formulario. Un ancestro con `overflow` puede impedir que las acciones sigan visibles al
  desplazarse.
- En una [fila interactiva](../packages/ui/src/list-row.tsx), deja las acciones secundarias
  fuera del enlace o botón principal. Usa un panel rosado para proyecciones y ciruela para
  deudas o pagos enviados.

## Personas y reparto

El [mapa de colores](../packages/ui/src/person-colors.ts) de la casa empieza por quien ve
la página y conserva el orden histórico de las demás personas, incluidas las inactivas.
Usa el ID del participante. Los nombres y los colores pueden repetirse.

Los avatares y la barra de presupuesto son decorativos. Muestra también los nombres,
los montos y el límite en texto. En un acuerdo identifica quién paga a quién.

## Formularios y diálogos

- Pasa `loadingLabel` al [botón](../packages/ui/src/button.tsx) también en reposo para
  reservar espacio. Si el botón que abrió un [diálogo](../packages/ui/src/dialog.tsx)
  desaparece al confirmar, proporciona `fallbackFocus`.
- Para un control propio dentro de [FieldShell](../apps/web/src/components/ui/field.tsx),
  indica `aria-invalid` y combina las referencias al error y la ayuda con `fieldDescription`.
  Un `MoneyInput` sin `label` necesita un nombre accesible externo.
- Conserva los importes que no se pudieron interpretar para que la persona los corrija.
  Evita guardar una compra mientras se lee una imagen del portapapeles.
- En formularios, pasa `name` a [SegmentedControl](../packages/ui/src/segmented-control.tsx)
  para usar botones de opción nativos con navegación por teclado.
