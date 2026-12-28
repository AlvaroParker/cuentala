import {
	Bell,
	Building2,
	DoorOpen,
	Download,
	KeyRound,
	LifeBuoy,
	Mail,
	MessageCircle,
	MonitorSmartphone,
	ScrollText,
	ShieldCheck,
	Split,
	Tags,
	Users,
} from "lucide-react";
import { Suspense } from "react";
import { listAccountSessions } from "@/lib/db/account-sessions";
import { connectedApplicationCount, householdCounts } from "@/lib/db/settings-counts";
import { formatCount } from "@/lib/util/format";
import type { Metadata } from "next";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { Page, SectionHeading } from "@cuentala/ui/page";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { HouseholdSettings } from "@/components/settings/household-settings";
import { LegacySettingsLinks } from "@/components/settings/legacy-settings-links";
import { Avatar } from "@cuentala/ui/avatar";
import { IconDisc, ListRow, RowList } from "@cuentala/ui/list-row";
import { SettingsFallback } from "@/components/settings/settings-fallback";
import { requireAccountPage } from "@/lib/auth/page";
import { canManageHousehold } from "@/lib/const/roles";
import { readNotificationSettings } from "@/lib/db/notification-settings";
import { findAppUserById } from "@/lib/db/users";
import { getPublicPages } from "@/lib/util/public-pages";

export const metadata: Metadata = { title: "Ajustes" };

async function Count({
	value,
	one,
	many,
	fallback,
}: {
	value: Promise<number | null>;
	one: string;
	many: string;
	fallback: string;
}) {
	const total = await value;
	return total === null ? fallback : formatCount(total, one, many);
}

function summary(value: Promise<number | null>, one: string, many: string, fallback: string) {
	return (
		<span className="block min-h-[1lh]">
			<Suspense
				fallback={
					<>
						<noscript>{fallback}</noscript>
						<span
							aria-hidden
							className="bg-paper-strong inline-block h-3 w-24 max-w-full rounded-full [@media(scripting:none)]:hidden"
						/>
					</>
				}
			>
				<Count value={value} one={one} many={many} fallback={fallback} />
			</Suspense>
		</span>
	);
}

export default async function SettingsPage() {
	const context = await requireAccountPage();
	const membership = context.kind === "household" ? context.membership : null;
	const canManage = membership && canManageHousehold(membership.role);
	const counts = canManage
		? householdCounts(membership.householdId, context.account.id).then((result) =>
				result.ok ? result.val : null,
			)
		: null;
	const sessions = listAccountSessions(context.account.id, context.sessionId).then((result) =>
		result.ok ? result.val.length : null,
	);
	const apps = connectedApplicationCount(context.account.id).then((result) =>
		result.ok ? result.val : null,
	);
	const [accountResult, notices] = await Promise.all([
		findAppUserById(context.account.id),
		context.kind === "household" ? readNotificationSettings(context.actor) : null,
	]);
	if (accountResult.err || !accountResult.val) throw new Error("Could not load the account.");
	const account = accountResult.val;
	const publicPages = getPublicPages();
	const enabled = notices?.ok ? notices.val?.preferences.enabled : undefined;
	return (
		<HouseholdMain
			className="settings-readable"
			accountId={context.account.id}
			householdId={membership?.householdId ?? null}
		>
			<SettingsFallback />
			<LegacySettingsLinks />
			<Page title="Ajustes">
				<div className="grid items-start gap-8 md:grid-cols-2 md:gap-9 lg:gap-14">
					<section>
						<SectionHeading>Tu cuenta</SectionHeading>
						<RowList className="mt-3">
							<ListRow
								chevron
								href="/settings/account"
								leading={
									<Avatar
										size={48}
										name={account.displayName}
										participantId={membership?.participantId ?? account.id}
									/>
								}
								title={account.displayName}
								description={`@${account.username}${account.email ? " · " + account.email : ""}`}
							/>
							<ListRow
								chevron
								href="/settings/account#correo"
								leading={<IconDisc icon={Mail} tone="blush" />}
								title="Correo y recuperación"
								description={
									account.emailVerified ? (
										"Correo verificado"
									) : (
										<span className="text-pending font-semibold">
											{account.email ? "Falta verificar tu correo" : "Falta agregar tu correo"}
										</span>
									)
								}
							/>
							<ListRow
								chevron
								href="/settings/account#contrasena"
								leading={<IconDisc icon={KeyRound} tone="blush" />}
								title="Contraseña"
								description="Cámbiala cuando quieras"
							/>
							<ListRow
								chevron
								href="/settings/account#sesiones"
								leading={<IconDisc icon={MonitorSmartphone} tone="blush" />}
								title="Sesiones abiertas"
								description={summary(
									sessions,
									"dispositivo",
									"dispositivos",
									"Revisa tus dispositivos",
								)}
							/>
							{membership && (
								<ListRow
									chevron
									href="/settings/notifications"
									leading={<IconDisc icon={Bell} tone="blush" />}
									title="Avisos por correo"
									description={
										enabled === undefined
											? "Configura tu resumen diario"
											: enabled
												? "Resumen diario activado"
												: "Resumen diario apagado"
									}
								/>
							)}
							<ListRow
								chevron
								href="/settings/data"
								leading={<IconDisc icon={MessageCircle} tone="blush" />}
								title="Asistentes de IA"
								description={summary(
									apps,
									"aplicación conectada",
									"aplicaciones conectadas",
									"Revisa tus aplicaciones conectadas",
								)}
							/>
							{membership && (
								<ListRow
									chevron
									href="/settings/data#exportar"
									leading={<IconDisc icon={Download} tone="blush" />}
									title="Exportar datos"
									description={
										canManage ? "Tus movimientos o los de la casa" : "Tus movimientos en esta casa"
									}
								/>
							)}
							{membership && (
								<li>
									<SignOutButton row showLabel />
								</li>
							)}
						</RowList>
					</section>
					<div className="grid min-w-0 gap-9">
						{membership && (
							<section>
								<SectionHeading>{membership.householdName}</SectionHeading>
								<RowList className="mt-3">
									{counts && (
										<>
											<HouseholdSettings initialName={membership.householdName} />
											<ListRow
												chevron
												href="/settings/users"
												leading={<IconDisc icon={Users} tone="blush" />}
												title="Personas y accesos"
												description={summary(
													counts.then((totals) => totals?.people ?? null),
													"persona",
													"personas",
													"Invitaciones y roles",
												)}
											/>
											<ListRow
												chevron
												href="/settings/categories"
												leading={<IconDisc icon={Tags} tone="blush" />}
												title="Categorías"
												description={summary(
													counts.then((totals) => totals?.categories ?? null),
													"categoría",
													"categorías",
													"Nombres e iconos",
												)}
											/>
											<ListRow
												chevron
												href="/settings/split-presets"
												leading={<IconDisc icon={Split} tone="blush" />}
												title="Divisiones guardadas"
												description={summary(
													counts.then((totals) => totals?.presets ?? null),
													"división",
													"divisiones",
													"Cómo repartir los gastos",
												)}
											/>
										</>
									)}
									<ListRow
										chevron
										href="/departures"
										leading={<IconDisc icon={DoorOpen} tone="blush" />}
										title="Salidas de la casa"
										description="Cuando alguien se va"
									/>
								</RowList>
							</section>
						)}
						<section>
							<SectionHeading>Tus casas</SectionHeading>
							<RowList className="mt-3">
								<ListRow
									chevron
									href="/households"
									leading={<IconDisc icon={Building2} tone="blush" />}
									title="Administrar tus casas"
									description="Cambia, crea o sal de una casa"
								/>
							</RowList>
						</section>
						{publicPages && (
							<section>
								<SectionHeading>Ayuda y privacidad</SectionHeading>
								<RowList className="mt-3">
									<ListRow
										chevron
										href={publicPages.support}
										leading={<IconDisc icon={LifeBuoy} tone="blush" />}
										title="Soporte"
										description="Respuestas y contacto"
									/>
									<ListRow
										chevron
										href={publicPages.privacy}
										leading={<IconDisc icon={ShieldCheck} tone="blush" />}
										title="Política de privacidad"
										description="Qué guardamos y cómo borrarlo"
									/>
									<ListRow
										chevron
										href={publicPages.terms}
										leading={<IconDisc icon={ScrollText} tone="blush" />}
										title="Términos de uso"
										description="Las reglas para usar Cuentala"
									/>
								</RowList>
							</section>
						)}
					</div>
				</div>
			</Page>
		</HouseholdMain>
	);
}
