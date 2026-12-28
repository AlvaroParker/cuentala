# Componentes de Cuentala

Los componentes que también usa la portada viven en `packages/ui/src/` y se importan por archivo, por
ejemplo `@cuentala/ui/button`. Aquí aparecen con la ruta `@cuentala/ui/`. Las demás rutas son relativas
a `apps/web/src/components/`. Los colores, la tipografía, el logo y las ilustraciones están en
`packages/brand`. Lleva un componente a `packages/ui` solo cuando ambas aplicaciones lo usen.

Cada firma usa los tipos de React.
`?` indica una propiedad opcional. Los ejemplos muestran fragmentos de uso y suponen que la
pantalla ya tiene sus datos y manejadores. Conserva la carga de datos y los permisos en el servidor.
Pasa funciones de interacción solo desde componentes de cliente.

## Pantallas

`@cuentala/ui/page` controla el ancho, el título y la navegación de vuelta. El ancho máximo predeterminado
es 1184 px. Un ancho menor se alinea a la izquierda dentro de esa columna. Usa `Page` directamente
dentro de `main` o de `HouseholdMain` sin añadir márgenes al contenedor. Este último vive en
`layout/household-tab-sync.tsx` y comprueba la identidad de la casa y la cuenta.

```tsx
type PageLink = { href: string; label: string };
type PageProps = {
	title: ReactNode;
	children: ReactNode;
	description?: ReactNode;
	leading?: ReactNode;
	actions?: ReactNode;
	back?: PageLink | { label: string; onClick: () => void };
	task?: boolean;
	width?: number;
	className?: string;
};
type SectionHeadingProps = { children: ReactNode; action?: PageLink; id?: string };
type HouseholdMainProps = {
	accountId: string;
	householdId: string | null;
	children: ReactNode;
	className?: string;
};
type StickyActionsProps = { summary?: ReactNode; children: ReactNode; className?: string };

<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
	<Page title="Registrar pago" back={{ href: "/", label: "Volver" }} task width={1000}>
		<form className="flex min-h-[70dvh] flex-col gap-5" onSubmit={review}>
			<SectionHeading action={{ href: "/transfers", label: "Ver pagos" }}>Qué cubre</SectionHeading>
			{expenses}
			<StickyActions summary={summary}>
				<Button type="submit">Revisar pago</Button>
			</StickyActions>
		</form>
	</Page>
</HouseholdMain>;
```

`description` va bajo el título y `leading` a su lado, por ejemplo con el avatar de la persona. Usa
`title={null}` cuando el propio detalle incluye el `h1`. Entrega `onClick` en `back` si una vista
interna debe comprobar cambios sin guardar antes de volver.

En móvil, `back` sustituye la cabecera y `task` oculta la barra inferior desde el primer render.
`layout/sticky-actions.tsx` va al final del formulario. Deja que su contenedor ocupe el alto
disponible y evita un ancestro con `overflow` que capture el desplazamiento. En escritorio queda en
el flujo normal y se puede incluir en el panel de revisión.

## Personas y reparto

El layout protegido proporciona un mapa para toda la casa. El primer color es el de quien ve la
página. Las demás personas, incluidas las inactivas, siguen el orden histórico y los cinco colores
se repiten. Usa el ID del participante, incluso cuando varias personas comparten el mismo nombre.

```tsx
// @cuentala/ui/avatar y @cuentala/ui/split-bar
type PersonColors = ReadonlyMap<string, 1 | 2 | 3 | 4 | 5>;
type PersonColorProviderProps = { colors: PersonColors; children: ReactNode };
type AvatarProps = { participantId: string; name: string; size?: number; className?: string };
type SplitPart = {
	participantId: string;
	name: string;
	amountMinor: number;
	valueLabel?: string;
	previousAmountMinor?: number;
};
type SplitBarProps = {
	parts: readonly SplitPart[];
	variant?: "large" | "thin" | "display";
	scroll?: boolean;
	currency?: string;
	label?: string;
	className?: string;
};

// En el servidor, con el padrón completo. Funciones de @cuentala/ui/person-colors.
const colors = personColors(viewerId, roster.participants.keys());
const backgroundColor = personColor(colors, participantId);
<PersonColorProvider colors={colors}>{children}</PersonColorProvider>;

// En una vista de cliente que necesite el mapa.
const palette = usePersonColors();

// En cualquier vista que ya tenga el proveedor.
<>
	<Avatar participantId={person.id} name={person.name} size={48} />
	{person.name}
	<SplitBar parts={parts} label="Reparto del arriendo" />
	<SplitBar variant="thin" parts={parts} currency="CLP" />
</>;
```

El avatar es decorativo y mide 44 px por defecto. Acompáñalo con el nombre. Ambas barras
exponen nombres y montos a lectores de pantalla. Los montos se entregan en unidades menores.
Si una parte es menor al 20 %, la barra grande muestra las proporciones en una franja de 14 px
y los nombres y montos debajo. Con `scroll`, las etiquetas se desplazan en una sola fila.
La barra delgada mide 14 px. `display` es la versión alta de la portada y lleva los nombres debajo cuando
no caben en los bloques. `valueLabel` muestra un
porcentaje o peso en vez del monto. `previousAmountMinor` añade el valor anterior al corregir.

En `@cuentala/ui/agreement-flow`, `PeoplePair` recibe los identificadores `from` y `to`, el mapa
`names` y, opcionalmente, `compact`. Acompaña los avatares con un texto que identifique quién
paga a quién. Cada `AgreementStep` renderiza un `li` con `step`, `title` y `children`. Usa `done`
para los pasos completados y `current` para el paso actual.

`BudgetBar`, de `@cuentala/ui/budget-bar`, distingue los gastos registrados (`spentMinor`) de
las cuentas previstas (`pendingMinor`). Si `limitMinor` es `null`, muestra una línea discontinua.
La barra es decorativa. Muestra también los importes y el límite en texto.

## Listas y paneles

```tsx
// @cuentala/ui/list-row
type RowListProps = ComponentProps<"ul">;
type IconDiscProps = {
	size?: number;
	tone?: "paper" | "blush" | "peach" | "mint";
	className?: string;
} & ({ icon: LucideIcon; children?: never } | { children: ReactNode; icon?: never });
type ListRowProps = {
	title: ReactNode;
	description?: ReactNode;
	leading?: ReactNode;
	amount?: ReactNode;
	status?: ReactNode;
	actions?: ReactNode;
	chevron?: boolean;
	selected?: boolean;
	className?: string;
} & (
	| ({ href: string; onClick?: never } & Pick<
			ComponentProps<typeof Link>,
			"onNavigate" | "prefetch"
	  >)
	| { onClick?: () => void; href?: never; onNavigate?: never; prefetch?: never }
);

<RowList aria-label="Últimos gastos">
	<ListRow
		leading={<IconDisc icon={Lightbulb} tone="peach" />}
		title="Cuenta de luz"
		description="12 dic · Pagó Nico"
		amount={formatMoney(total)}
		status={<span className="text-danger">Debes {formatMoney(share)}</span>}
		href={href}
		chevron
	/>
</RowList>;

// @cuentala/ui/panel y ui/disclosure.tsx
type PanelProps = ComponentProps<"div"> & { tone?: "surface" | "blush" | "plum" };
type HeroAmountProps = ComponentProps<"p"> & { size?: "default" | "home" };
type DisclosureProps = ComponentProps<"details"> & { summary: ReactNode };

<Panel tone="plum">
	<p>Le debes a Nico</p>
	<HeroAmount size="home" className="text-surface">
		{formatMoney(balance)}
	</HeroAmount>
</Panel>;
<Disclosure summary="Más opciones">{fields}</Disclosure>;
```

Las acciones de una fila aparecen debajo y quedan fuera del botón o enlace principal.
Usa un panel blanco para el objeto sobre el que se actúa, rosado para una proyección y ciruela
para una deuda o un pago enviado. Los importes de `HeroAmount` se formatean en la vista.

## Botones, estados y diálogos

```tsx
// @cuentala/ui/button
type ActionProps = {
	arrow?: boolean;
	size?: "sm" | "md";
	variant?: "primary" | "secondary" | "danger" | "ghost" | "text";
};
type ButtonProps = ComponentProps<"button"> &
	ActionProps & {
		loading?: boolean;
		loadingLabel?: string;
	};
type ButtonLinkProps = ComponentProps<typeof Link> & ActionProps;

<Button type="submit" loading={saving} loadingLabel="Guardando…">
	Guardar
</Button>;
<ButtonLink href="/expenses" variant="text" arrow>
	Ver todos
</ButtonLink>;
<a href="/login" className={buttonClassName({ variant: "secondary", className: "w-full" })}>
	Ingresar
</a>;

// ui/badge.tsx, ui/notice.tsx, ui/form-alert.tsx, ui/empty-state.tsx y ui/skeleton.tsx
type BadgeProps = {
	children: ReactNode;
	className?: string;
	tone?: "neutral" | "pending" | "paid" | "settled";
};
type NoticeProps = {
	tone?: "info" | "pending" | "danger" | "success";
	title?: ReactNode;
	children: ReactNode;
	action?: ReactNode;
	icon?: ReactNode;
	trailing?: ReactNode;
	role?: "alert" | "status" | "note";
	className?: string;
};
type FormAlertProps = { children: ReactNode };
type EmptyStateProps = {
	action?: ReactNode;
	description?: ReactNode;
	icon?: LucideIcon;
	illustration?: "mudanza" | "boleta" | "ampolleta" | "llave";
	title: string;
};
type SkeletonProps = { className?: string };

<Badge tone="pending">Por revisar</Badge>;
<Notice tone="pending" title="Espera el acuerdo antes de pagar.">
	Si cambia a quién le pagas, todos tienen que aceptar primero.
</Notice>;
<FormAlert>{error}</FormAlert>;
<EmptyState title="Todo pagado." illustration="ampolleta" description="No quedan cuentas." />;
<Skeleton className="h-11 w-60" />;

// @cuentala/ui/dialog
type DialogProps = {
	open: boolean;
	onClose: () => void;
	title: string;
	children: ReactNode;
	description?: string;
	actions?: ReactNode;
	size?: "default" | "lg" | "wide" | "page";
	focusTitle?: boolean;
	fallbackFocus?: RefObject<HTMLElement | null>;
	scrollableReview?: boolean;
};

<Dialog
	open={open}
	onClose={close}
	title="Revisa el pago"
	scrollableReview
	size="lg"
	actions={
		<>
			<Button onClick={confirm}>Sí, registrar pago</Button>
			<Button variant="secondary" onClick={close}>
				Todavía no
			</Button>
		</>
	}
>
	{review}
</Dialog>;
```

Los botones miden al menos 52 px o 44 px en tamaño pequeño. La acción de texto mide al menos
44 px. Entrega `loadingLabel` también en reposo para reservar el ancho. El diálogo admite paneles
de 460, 520 o 720 px. Con `size="page"` el editor ocupa la pantalla y conserva la navegación. La primera acción va arriba en móvil y a la derecha en escritorio.
Si el botón de origen desaparece al confirmar, proporciona `fallbackFocus`.

## Campos

```tsx
// ui/field.tsx
type FieldOptions = { id: string; label: string; error?: string; hint?: string };
type FieldProps = FieldOptions & ComponentProps<"input">;
type SelectFieldProps = FieldOptions & ComponentProps<"select">;
type TextareaFieldProps = FieldOptions & ComponentProps<"textarea">;
type FieldShellProps = FieldOptions & { children: ReactNode; large?: boolean };

<Field id="fecha" label="Fecha" type="date" error={errors.date} />;
<SelectField id="categoria" label="Categoría">
	{options}
</SelectField>;
<TextareaField id="nota" label="Nota" hint="Opcional" />;
<FieldShell id="custom" label="Nombre">
	<input id="custom" className="relative" />
</FieldShell>;

// ui/money-input.tsx
type MoneyInputProps = Omit<
	InputHTMLAttributes<HTMLInputElement>,
	"onChange" | "prefix" | "type" | "value"
> & {
	label?: string;
	hint?: string;
	error?: string;
	discount?: boolean;
	groupDigits?: boolean;
	unreadable?: string;
	value: number | null;
	variant?: "default" | "large";
	onValueChange: (value: number | null, unreadable?: string) => void;
};

<MoneyInput
	id="monto"
	label="Monto en pesos"
	variant="large"
	value={amount}
	unreadable={raw}
	onValueChange={(value, text) => {
		setAmount(value);
		setRaw(text);
	}}
/>;

// ui/choice-field.tsx
type ChoiceFieldProps = Omit<ComponentProps<"input">, "id" | "type"> & {
	id: string;
	label: string;
	type?: "checkbox" | "radio" | "switch";
	hint?: ReactNode;
};
<ChoiceField
	id="aviso"
	type="switch"
	label="Resumen diario por correo"
	checked={on}
	onChange={toggle}
/>;

// ui/attachment-input.tsx
type AttachmentInputProps = {
	accept: readonly string[];
	label: string;
	hint: string;
	onChange: (file: File) => void;
	chooseLabel?: string;
	compact?: boolean;
	disabled?: boolean;
	file?: File | null;
	id?: string;
	onClear?: () => void;
	onReadingChange?: (reading: boolean) => void;
};
<AttachmentInput
	accept={["image/jpeg", "image/png"]}
	label="Boleta"
	chooseLabel="Adjuntar boleta"
	hint="JPG o PNG"
	onChange={setFile}
	onReadingChange={setReading}
/>;
```

La etiqueta accesible se conserva aunque se muestre el error en su lugar. Para un control
personalizado dentro de `FieldShell`, pasa `aria-invalid` y usa
`fieldDescription({ id, label, error, hint }, describedBy)` para combinar las referencias.
Un `MoneyInput` sin `label` requiere un nombre accesible externo. Mantén el texto que no se pudo
interpretar y evita guardar una compra mientras se lee una imagen del portapapeles.

## Filtros y períodos

```tsx
// @cuentala/ui/filter-chips y @cuentala/ui/segmented-control
type ChoiceProps<T extends string> = {
	label: string;
	options: readonly { value: T; label: ReactNode; count?: number; disabled?: boolean }[];
	value: T;
	onChange: (value: T) => void;
	className?: string;
};
type SegmentedControlProps<T extends string> = ChoiceProps<T> & {
	columns?: 2 | 3 | 4;
	name?: string;
};

<FilterChips label="Estado" options={filters} value={state} onChange={setState} />;
<SegmentedControl
	name="splitMode"
	label="Reparto"
	columns={2}
	options={modes}
	value={mode}
	onChange={setMode}
/>;

// ui/month-stepper.tsx
type Step = string | (() => void) | null;
type MonthStepperProps = {
	label: string;
	previous: Step;
	next: Step;
	disabled?: boolean;
	onChoose?: () => void;
	className?: string;
};
<MonthStepper label="Diciembre de 2026" previous="?month=2026-11" next={null} />;
```

`FilterChips` recibe `ChoiceProps` y muestra el recuento cuando existe. En un formulario, pasa
`name` a `SegmentedControl` para usar botones de opción nativos con navegación por teclado.
Sin `name`, cada opción es un botón independiente. El selector de mes acepta
un enlace o una función en cada dirección. Usa `null` para deshabilitarla.

## Acceso y estados de página

```tsx
// auth/auth-layout.tsx y auth/auth-card.tsx
type AuthArtwork = "llave" | "mudanza" | "boleta";
type AuthLayoutProps = { children: ReactNode; artwork?: AuthArtwork };
type AuthCardProps = {
	children: ReactNode;
	title: string;
	artwork?: AuthArtwork;
	focusTitle?: boolean;
};
type AuthTextProps = { children: ReactNode };
type AuthFooterProps = { children: ReactNode };

<AuthLayout>{login}</AuthLayout>;
<AuthCard title="Revisa tu correo" artwork="llave" focusTitle>
	<AuthText>{instructions}</AuthText>
	<AuthFooter>
		<ButtonLink href="/login" variant="text">
			Volver a ingresar
		</ButtonLink>
	</AuthFooter>
</AuthCard>;
<SessionUnavailable />;

// layout/page-loading.tsx y layout/system-message.tsx
type PageLoadingProps = { label?: string; rowsOnly?: boolean };
type SystemMessageProps = {
	title: string;
	description: string;
	children: ReactNode;
	error?: boolean;
};
type LoadErrorProps = {
	title: string;
	description: string;
	retry: () => void;
	label?: string;
	showHome?: boolean;
};
<PageLoading label="Cargando ajustes" rowsOnly />;
<SystemMessage title="No encontramos el gasto" description={message}>
	<ButtonLink href="/expenses" arrow>
		Volver a gastos
	</ButtonLink>
</SystemMessage>;
<LoadError retry={retry} title="No pudimos cargar tus ajustes" description={message} />;
```

## Navegación

El layout protegido monta estos componentes una vez y conserva la sincronización entre pestañas.
Sin una casa seleccionada, `AppShell` muestra los accesos de la cuenta. La barra móvil conserva
el espacio que ocupa si las etiquetas pasan a otra fila.

```tsx
// layout/household-tab-sync.tsx, layout/app-shell.tsx y layout/house-switcher.tsx
type HouseholdTabSyncProps = {
	accountId: string;
	householdId: string | null;
	children: ReactNode;
};
type AppShellProps = {
	children: ReactNode;
	membership: HouseholdMembership | null;
	memberships: HouseholdMembership[];
	user: SessionUser;
};
type HouseSwitcherProps = {
	membership: HouseholdMembership;
	memberships: HouseholdMembership[];
	user: SessionUser;
};
<HouseholdTabSync accountId={account.id} householdId={membership?.householdId ?? null}>
	<AppShell membership={membership} memberships={memberships} user={account}>
		{children}
	</AppShell>
</HouseholdTabSync>;
<HouseSwitcher membership={current} memberships={memberships} user={account} />;

// layout/navigation.tsx y layout/sign-out-button.tsx
type SignOutButtonProps = {
	className?: string;
	showLabel?: boolean;
	menuItem?: boolean;
	row?: boolean;
};
<DesktopNavigation />;
<MobileNavigation />;
<SignOutButton showLabel row />;
```
