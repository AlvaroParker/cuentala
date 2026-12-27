"use client";

import { Check, LoaderCircle, RefreshCw } from "lucide-react";
import { SectionHeading } from "@/components/layout/page";
import { type FormEvent, type ReactNode, useState, useTransition } from "react";
import { ChoiceField } from "@/components/ui/choice-field";
import { Notice } from "@/components/ui/notice";
import { Button, ButtonLink } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import type { ApiResult } from "@/lib/api/client";
import { saveNotificationDefaults, saveNotificationPreferences } from "@/lib/api/notifications";
import {
	FIRST_NOTIFICATION_HOUR,
	LAST_NOTIFICATION_HOUR,
	NOTIFICATION_KINDS,
	NOTIFICATION_LEAD_DAYS,
} from "@/lib/const/notifications";
import { santiagoDate } from "@/lib/types/household-bills";
import {
	STALE_NOTIFICATION_SETTINGS,
	type NotificationChoices,
	type NotificationSettingsView,
} from "@/lib/types/notifications";
import { formatExpenseDate } from "@/lib/util/format";

const HOURS = Array.from(
	{ length: LAST_NOTIFICATION_HOUR - FIRST_NOTIFICATION_HOUR + 1 },
	(_, index) => FIRST_NOTIFICATION_HOUR + index,
);

const DISABLED_SELECT =
	"disabled:border-line disabled:bg-paper-strong disabled:text-ink-muted disabled:opacity-100";

type Saved = ApiResult<{ settings: NotificationSettingsView }>;

function pickChoices({ hour, kinds, leadDays }: NotificationChoices): NotificationChoices {
	return { hour, kinds, leadDays };
}

function sameChoices(a: NotificationChoices, b: NotificationChoices) {
	return (
		a.hour === b.hour &&
		a.leadDays === b.leadDays &&
		NOTIFICATION_KINDS.every(({ key }) => a.kinds[key] === b.kinds[key])
	);
}

/** Used by each card, with its result in a reserved line. */
function useSave() {
	const [error, setError] = useState<{ message: string; stale: boolean } | null>(null);
	const [notice, setNotice] = useState("");
	const [pending, startTransition] = useTransition();
	return {
		clear() {
			setError(null);
			setNotice("");
		},
		error,
		fail(message: string) {
			setError({ message, stale: false });
			setNotice("");
		},
		notice,
		pending,
		/**
		 * `accept` keeps the answer only when it still shows what this card sent. Otherwise another tab
		 * saved right after, and taking its revision would let this card's older choices overwrite it.
		 */
		save(
			request: () => Promise<Saved>,
			accept: (settings: NotificationSettingsView) => boolean,
			message: string,
		) {
			setError(null);
			setNotice("");
			startTransition(async () => {
				const result = await request();
				if (result.err) {
					setError({ message: result.val.message, stale: result.val.code === "STALE_SETTINGS" });
				} else if (accept(result.val.settings)) {
					setNotice(message);
				} else {
					setError({ message: STALE_NOTIFICATION_SETTINGS, stale: true });
				}
			});
		},
	};
}

interface CardProps {
	children: ReactNode;
	description?: string;
	id: string;
	/** True while either card is saving, so one tab sends one change at a time. */
	locked: boolean;
	onSubmit: () => void;
	saveLabel: string;
	state: ReturnType<typeof useSave>;
	title: string;
}

function NotificationCard({
	children,
	description,
	id,
	locked,
	onSubmit,
	saveLabel,
	state,
	title,
}: CardProps) {
	const { error, notice, pending } = state;
	return (
		<section aria-labelledby={`${id}-title`} className="min-w-0">
			{description ? (
				<>
					<SectionHeading id={`${id}-title`}>{title}</SectionHeading>
					<p className="text-ink-muted my-4">{description}</p>
				</>
			) : (
				<h2 className="sr-only" id={`${id}-title`}>
					{title}
				</h2>
			)}
			<form
				// The scroll margin keeps a focused control clear of the fixed bars on small screens.
				className="grid min-w-0 gap-4 [&_:is(input,select,button)]:scroll-my-28"
				onSubmit={(event: FormEvent<HTMLFormElement>) => {
					event.preventDefault();
					if (locked) return;
					if (error?.stale) window.location.reload();
					else onSubmit();
				}}
			>
				{children}
				<div className="flex flex-col-reverse items-start gap-2">
					{/* Both regions stay mounted, so screen readers announce each new result. */}
					<div className="min-h-10 min-w-0 text-sm leading-5">
						<p className="text-danger" role="alert">
							{error?.message}
						</p>
						<p className="text-positive-strong" role="status">
							{notice}
						</p>
					</div>
					{/* One button throughout: disabling or replacing it would drop keyboard focus. */}
					<Button
						aria-disabled={locked}
						className="shrink-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-55"
						type="submit"
						variant={error?.stale || description ? "secondary" : "primary"}
					>
						{pending ? (
							<LoaderCircle aria-hidden className="animate-spin" size={16} />
						) : error?.stale ? (
							<RefreshCw aria-hidden size={16} />
						) : (
							<Check aria-hidden size={16} />
						)}
						{pending ? "Guardando…" : error?.stale ? "Cargar versión actual" : saveLabel}
					</Button>
				</div>
			</form>
		</section>
	);
}

interface ChoiceFieldsProps {
	disabled: boolean;
	id: string;
	onChange: (choices: NotificationChoices) => void;
	value: NotificationChoices;
}

/** Always visible, so following the household shows exactly what will arrive and nothing moves. */
function ChoiceFields({ disabled, id, onChange, value }: ChoiceFieldsProps) {
	return (
		<>
			<fieldset className="min-w-0" disabled={disabled}>
				<legend className="sr-only">Qué incluye el resumen</legend>
				{NOTIFICATION_KINDS.map(({ description, key, label }) => (
					<ChoiceField
						key={key}
						label={label}
						hint={description}
						id={`${id}-${key}`}
						checked={value.kinds[key]}
						onChange={(event) =>
							onChange({ ...value, kinds: { ...value.kinds, [key]: event.target.checked } })
						}
					/>
				))}
			</fieldset>
			<div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(9.5rem,100%),1fr))] gap-3">
				<SelectField
					className={DISABLED_SELECT}
					disabled={disabled}

					id={`${id}-hour`}
					label="Enviar desde las"
					onChange={(event) => onChange({ ...value, hour: Number(event.target.value) })}
					value={value.hour}
				>
					{HOURS.map((hour) => (
						<option key={hour} value={hour}>
							{String(hour).padStart(2, "0")}:00
						</option>
					))}
				</SelectField>
				<SelectField
					className={DISABLED_SELECT}
					disabled={disabled || !value.kinds.bill_due}

					id={`${id}-lead`}
					label="Vencimientos"
					onChange={(event) => onChange({ ...value, leadDays: Number(event.target.value) })}
					value={value.leadDays}
				>
					{NOTIFICATION_LEAD_DAYS.map((days) => (
						<option key={days} value={days}>
							{days === 1 ? "1 día antes" : `${days} días antes`}
						</option>
					))}
				</SelectField>
			</div>
		</>
	);
}

function Destination({ email, emailVerified, lastSentAt }: NotificationSettingsView) {
	if (emailVerified)
		return (
			<p className="text-ink-muted text-sm">
				Correo verificado.{" "}
				{lastSentAt
					? `Último resumen: ${formatExpenseDate(santiagoDate(new Date(lastSentAt)))}.`
					: "Todavía no te hemos enviado ninguno."}
			</p>
		);
	return (
		<Notice
			tone="pending"
			title={email ? "Falta verificar tu correo." : "Tu cuenta no tiene un correo."}
			action={
				<ButtonLink variant="text" arrow href="/settings/account#correo">
					{email ? "Verificar correo" : "Agregar y verificar un correo"}
				</ButtonLink>
			}
		>
			Puedes guardar tus preferencias. Empezaremos cuando verifiques tu correo.
		</Notice>
	);
}
interface NotificationSettingsProps {
	canManage: boolean;
	initialSettings: NotificationSettingsView;
	mailAvailable: boolean;
}

export function NotificationSettings({
	canManage,
	initialSettings,
	mailAvailable,
}: NotificationSettingsProps) {
	// The address, the last summary and what the household uses now, from the latest answer.
	const [settings, setSettings] = useState(initialSettings);
	// Each card keeps the revision of the choices it shows until it saves them or the page reloads.
	// Saving one card never refreshes the other's revision, so its older choices still conflict.
	const [ownRevision, setOwnRevision] = useState(initialSettings.preferences.revision);
	const [defaultsRevision, setDefaultsRevision] = useState(initialSettings.defaults.revision);
	const [enabled, setEnabled] = useState(initialSettings.preferences.enabled);
	const [follows, setFollows] = useState(initialSettings.preferences.followsHousehold);
	const [own, setOwn] = useState(() => pickChoices(initialSettings.preferences));
	const [defaults, setDefaults] = useState(() => pickChoices(initialSettings.defaults));
	const personal = useSave();
	const household = useSave();
	const locked = personal.pending || household.pending;
	const choices = follows ? pickChoices(settings.defaults) : own;

	function savedOutcome() {
		if (!enabled) return "No recibirás avisos.";
		if (!settings.emailVerified) return "Empezaremos cuando verifiques tu correo.";
		if (!mailAvailable) return "Empezaremos cuando se active el envío de correos.";
		return "Recibirás las novedades desde ahora.";
	}

	function savePersonal() {
		if (enabled && !Object.values(choices.kinds).some(Boolean)) {
			personal.fail(
				follows
					? "La casa no tiene ningún tipo de aviso activo. Elige los tuyos."
					: "Elige al menos un tipo de aviso.",
			);
			return;
		}
		const sent = { ...choices, enabled, followsHousehold: follows, revision: ownRevision };
		personal.save(
			() => saveNotificationPreferences(sent),
			(saved) => {
				const { preferences } = saved;
				const same =
					preferences.enabled === sent.enabled &&
					preferences.followsHousehold === sent.followsHousehold &&
					(sent.followsHousehold || sameChoices(preferences, sent));
				if (!same) return false;
				setOwnRevision(preferences.revision);
				setSettings(saved);
				return true;
			},
			`Guardado. ${savedOutcome()}`,
		);
	}

	function saveDefaults() {
		const sent = { ...defaults, revision: defaultsRevision };
		household.save(
			() => saveNotificationDefaults(sent),
			(saved) => {
				if (!sameChoices(saved.defaults, sent)) return false;
				setDefaultsRevision(saved.defaults.revision);
				setSettings(saved);
				return true;
			},
			"Preferencias de la casa guardadas.",
		);
	}

	return (
		<>
			{mailAvailable ? null : (
				<Notice tone="pending" className="mb-4">
					El envío de correos no está disponible por ahora. Puedes guardar tus preferencias y se
					aplicarán cuando se active.
				</Notice>
			)}
			<div className="grid items-start gap-8 md:grid-cols-2 md:gap-9 lg:gap-14">
				<NotificationCard
					id="own-notifications"
					locked={locked}
					onSubmit={savePersonal}
					saveLabel="Guardar mis avisos"
					state={personal}
					title="Tu resumen"
				>
					<ChoiceField
						type="switch"
						className="border-line border-y py-4"
						id="summary-enabled"
						label="Recibir el resumen"
						hint={settings.email ? `Llega a ${settings.email}` : undefined}
						checked={enabled}
						disabled={personal.pending}
						onChange={(event) => {
							setEnabled(event.target.checked);
							personal.clear();
						}}
					/>
					<Destination {...settings} />
					<fieldset className="min-w-0" disabled={!enabled || personal.pending}>
						<legend className="mb-2 text-[.9375rem] font-bold">¿Qué avisos?</legend>
						<div className="bg-paper-strong grid grid-cols-2 gap-1 rounded-[26px] p-1">
							{[
								{ label: "Los de la casa", value: true },
								{ label: "Elegir los míos", value: false },
							].map(({ label, value }) => (
								<label
									key={label}
									className="has-checked:bg-ink has-checked:text-surface has-focus-visible:outline-danger hover:bg-blush relative grid min-h-11 cursor-pointer place-items-center rounded-full px-2 py-1.5 text-center text-[.9375rem] font-bold [overflow-wrap:anywhere] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-disabled:cursor-not-allowed has-disabled:opacity-65"
								>
									<input
										type="radio"
										className="absolute inset-0 size-full cursor-pointer opacity-0"
										checked={follows === value}
										name="notification-source"
										onChange={() => {
											if (!value) setOwn(pickChoices(settings.defaults));
											setFollows(value);
											personal.clear();
										}}
									/>
									{label}
								</label>
							))}
						</div>
					</fieldset>
					<ChoiceFields
						disabled={!enabled || follows || personal.pending}
						id="own-notifications"
						onChange={(next) => {
							setOwn(next);
							personal.clear();
						}}
						value={choices}
					/>
					<p className="text-ink-muted text-xs leading-5">
						Hora de Santiago. Puede llegar un poco después. El correo no incluye enlaces de pago,
						números de cliente ni datos bancarios. Los detalles se ven en la app.
					</p>
				</NotificationCard>
				{canManage ? (
					<NotificationCard
						description="Los usa quien elige “Los de la casa”. No activan el correo de nadie. Cada persona decide si quiere recibirlo."
						id="household-notifications"
						locked={locked}
						onSubmit={saveDefaults}
						saveLabel="Guardar para la casa"
						state={household}
						title="Para la casa"
					>
						<ChoiceFields
							disabled={household.pending}
							id="household-notifications"
							onChange={(next) => {
								setDefaults(next);
								household.clear();
							}}
							value={defaults}
						/>
					</NotificationCard>
				) : null}
			</div>
		</>
	);
}
