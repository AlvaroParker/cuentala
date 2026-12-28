import type { ReactNode } from "react";
import Image from "next/image";
import logo from "@cuentala/brand/assets/cuentala.svg";
import { Eye, Pencil, RefreshCw, ReceiptText } from "lucide-react";
import { Button } from "@cuentala/ui/button";
import { Disclosure } from "@/components/ui/disclosure";
import { Panel } from "@cuentala/ui/panel";
import { SelectField } from "@/components/ui/field";
import { RowList } from "@cuentala/ui/list-row";
import { BRAND } from "@cuentala/brand";
import type { HouseholdSummary } from "@/lib/types/household";

interface ConsentFormProps {
	clientName: string;
	fields: Record<string, string>;
	households: HouseholdSummary[];
	/** Null when the choice is ambiguous: the person must pick a household explicitly. */
	selectedHouseholdId: string | null;
	scopes: string[];
	/** Null when this installation publishes no policy. */
	privacyUrl: string | null;
}

const scopeLabels: Record<string, string> = {
	"drafts:read": "Ver tus borradores, incluso los privados, y los compartidos en la casa",
	"drafts:write":
		"Crear, editar, compartir y descartar borradores. Para publicarlos también necesita permiso para crear gastos",
	"bills:observe":
		"Enviar avisos de boletas para que la casa los revise. Este permiso no permite ver gastos ni registrar pagos o reembolsos.",
	"bills:read":
		"Ver las cuentas del mes de la casa, con su proveedor, vencimiento y monto. Este permiso no permite ver gastos, pagos ni números de cliente.",
	"budgets:read":
		"Ver tus presupuestos privados y los de la casa, gastos por categoría y cuentas previstas",
	"expenses:read": "Ver gastos, productos y sus precios, saldos, comprobantes y participantes",
	"expenses:write": "Crear y modificar gastos y comprobantes",
	"reimbursements:preview":
		"Calcular qué gastos cubriría un pago tuyo a otra persona y cuánto quedarías debiendo, y avisarte si ya registraste uno parecido. Este permiso no permite registrar pagos.",
	"reimbursements:write": "Cambiar pagos, montos abiertos y comprobantes",
	"settlements:read":
		"Ver quién le debe a quién en la casa, los gastos que se podrían compensar y el dinero que enviaste o recibiste y aún no cubre gastos. Este permiso no permite proponer ni aceptar acuerdos.",
	"statements:read":
		"Ver tu estado de cuenta de cada mes, con tus gastos, transferencias, acuerdos y saldos. Este permiso no permite ver el de otras personas, abrir comprobantes ni cambiar nada.",
	offline_access: "Mantener la conexión cuando no estés usando la aplicación",
};

export function ConsentForm({
	clientName,
	fields,
	households,
	selectedHouseholdId,
	scopes,
	privacyUrl,
}: ConsentFormProps) {
	// The authorization page checks this callback against the client's registration.
	const host = fields.redirect_uri ? new URL(fields.redirect_uri).host : null;
	const id = fields.client_id;
	const code = id.length > 9 ? `${id.slice(0, 4)}-${id.slice(-4)}` : id;
	return (
		<ConsentPanel title={`¿Conectar ${clientName}?`}>
			<p className="text-ink-muted mt-2">
				Podrá actuar en tu nombre. La desconectas cuando quieras desde Ajustes.
			</p>
			<form action="/oauth/authorize/decision" method="post">
				{Object.entries(fields).map(([name, value]) => (
					<input key={name} name={name} type="hidden" value={value} />
				))}
				<div className="my-5">
					<SelectField
						id="consent-household"
						label="Casa que podrá usar"
						name="household_id"
						required
						defaultValue={selectedHouseholdId ?? (households.length === 1 ? households[0]?.id : "")}
						hint="Queda ligada a esta casa, aunque después cambies de casa."
					>
						{!selectedHouseholdId && households.length > 1 && (
							<option value="" disabled>
								Elige una casa
							</option>
						)}
						{households.map((household) => (
							<option key={household.id} value={household.id}>
								{household.name}
							</option>
						))}
					</SelectField>
				</div>
				<h2 className="font-bold">Podrá</h2>
				<RowList className="mt-2">
					{scopes.map((scope) => {
						const Icon =
							scope === "offline_access"
								? RefreshCw
								: scope.startsWith("bills:")
									? ReceiptText
									: scope.endsWith(":write")
										? Pencil
										: Eye;
						return (
							<li
								key={scope}
								className="flex items-center gap-3 py-3 text-[.9375rem] leading-[1.4]"
							>
								<Icon size={20} aria-hidden />
								<span className="min-w-0 [overflow-wrap:anywhere]">
									{scopeLabels[scope] ?? scope}
								</span>
							</li>
						);
					})}
				</RowList>
				<p className="text-ink-muted mt-3.5 text-sm">
					La aplicación recibirá datos tuyos y de las demás personas de esta casa, y los tratará
					según su propia política de privacidad.
					{privacyUrl && (
						<>
							{" "}
							<a
								className="text-ink font-bold underline underline-offset-4"
								href={privacyUrl}
								rel="noopener noreferrer"
								target="_blank"
							>
								Privacidad en {BRAND.name}
								<span className="sr-only"> (se abre en otra pestaña)</span>
							</a>
						</>
					)}
				</p>
				<p className="text-ink-muted mt-2 text-sm">
					Registro de la aplicación:{" "}
					<strong className="text-ink" translate="no">
						{code}
					</strong>
					. Otra aplicación puede usar el mismo nombre. Comprueba el dominio y el registro completo.
				</p>
				{host && (
					<p className="text-ink-muted mt-1 text-sm">
						Al continuar, volverás a{" "}
						<bdi className="text-ink font-bold [overflow-wrap:anywhere]" dir="ltr" translate="no">
							{host}
						</bdi>
						.
					</p>
				)}
				<Disclosure summary="Ver registro completo" className="mt-2 text-[.9375rem]">
					<code className="block pb-2 text-sm [overflow-wrap:anywhere]" translate="no">
						{id}
					</code>
				</Disclosure>
				<div className="mt-2 grid gap-2">
					<Button name="decision" type="submit" value="approve">
						Permitir conexión
					</Button>
					<Button variant="secondary" formNoValidate name="decision" type="submit" value="deny">
						Cancelar
					</Button>
				</div>
			</form>
		</ConsentPanel>
	);
}

export function ConsentPanel({ title, children }: { title: string; children: ReactNode }) {
	return (
		<main className="grid min-h-dvh place-items-center px-4 py-7">
			<div className="@container w-full max-w-[560px] min-w-0">
				<Image
					src={logo}
					className="mx-auto mb-6 h-auto"
					alt={BRAND.name}
					width={150}
					height={28}
					unoptimized
				/>
				<Panel role="region" aria-labelledby="consent-title">
					<h1
						id="consent-title"
						className="font-display text-[min(2.0625rem,14cqw)] leading-[1.08]"
					>
						{title}
					</h1>
					{children}
				</Panel>
			</div>
		</main>
	);
}
