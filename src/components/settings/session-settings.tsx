"use client";

import { Monitor, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import { IconDisc, RowList } from "@/components/ui/list-row";
import { SectionHeading } from "@/components/layout/page";
import { focusLinkedSection } from "@/components/settings/focus-linked-section";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useHydrated } from "@/components/ui/use-hydrated";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { endOtherSessions, endSession } from "@/lib/api/account-access";
import type { SessionPolicy } from "@/lib/auth/session-policy";
import type { AccountSession } from "@/lib/types/account-session";
import { formatCount } from "@/lib/util/format";

/** Enough to spot something odd at a glance; the rest are one press away. */
const COLLAPSED_COUNT = 5;

interface SessionSettingsProps {
	policy: SessionPolicy;
	now: string;
	/** Null when the list could not be loaded. */
	sessions: AccountSession[] | null;
}

/** Match LocalDateTime: Chile for the initial HTML, then the device’s own time zone. */
function SessionDate({
	value,
	now,
	activity = false,
}: {
	value: string;
	now: string;
	activity?: boolean;
}) {
	const timeZone = useHydrated() ? undefined : "America/Santiago";
	const date = new Date(value);
	const reference = new Date(now);
	const day = new Intl.DateTimeFormat("en-CA", { timeZone });
	const today = day.format(reference);
	const then = day.format(date);
	const recent = activity && then === today;
	const text = recent
		? new Intl.DateTimeFormat("es-CL", {
				hour: "2-digit",
				minute: "2-digit",
				hourCycle: "h23",
				timeZone,
			}).format(date)
		: new Intl.DateTimeFormat("es-CL", {
				day: "numeric",
				month: "short",
				year: activity && then.slice(0, 4) !== today.slice(0, 4) ? "numeric" : undefined,
				timeZone,
			}).format(date);
	return (
		<time dateTime={value}>
			{recent ? "hoy, " : "el "}
			{text}
		</time>
	);
}

export function SessionSettings({ policy, sessions, now }: SessionSettingsProps) {
	const router = useRouter();
	const [endedIds, setEndedIds] = useState<ReadonlySet<string>>(new Set());
	const [endingId, setEndingId] = useState<string | null>(null);
	const [confirmingAll, setConfirmingAll] = useState(false);
	const [expanded, setExpanded] = useState(false);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState<ReactNode>(null);
	const [pending, startTransition] = useTransition();
	const noticeRef = useRef<HTMLParagraphElement>(null);
	useEffect(() => {
		if (notice) noticeRef.current?.focus();
	}, [notice]);

	const open = (sessions ?? []).filter(({ id }) => !endedIds.has(id));
	const others = open.filter(({ current }) => !current);
	const visible = expanded ? open : open.slice(0, COLLAPSED_COUNT);

	function finish(ended: AccountSession[], message: ReactNode) {
		setEndedIds((current) => new Set([...current, ...ended.map(({ id }) => id)]));
		setNotice(message);
		router.refresh();
	}

	function end(session: AccountSession) {
		setError("");
		setNotice("");
		setEndingId(session.id);
		startTransition(async () => {
			const result = await endSession(session.id);
			if (result.err) setError(result.val.message);
			else
				finish(
					[session],
					<>
						Cerraste la sesión en {session.deviceLabel} iniciada el{" "}
						<LocalDateTime value={session.createdAt} />.
					</>,
				);
			setEndingId(null);
		});
	}

	function endOthers() {
		setError("");
		startTransition(async () => {
			const result = await endOtherSessions();
			if (result.err) {
				setError(result.val.message);
				return;
			}
			setConfirmingAll(false);
			finish(others, "Cerraste las demás sesiones. Solo queda abierta la de este dispositivo.");
		});
	}

	function closeDialog() {
		if (pending) return;
		setConfirmingAll(false);
		setError("");
	}

	return (
		<section
			aria-labelledby="session-settings-title"
			id="sesiones"
			ref={focusLinkedSection}
			tabIndex={-1}
			className="min-w-0 scroll-mt-4"
		>
			<SectionHeading id="session-settings-title">Sesiones abiertas</SectionHeading>
			<p className="text-ink-muted mt-1">Si no reconoces una, ciérrala y cambia tu contraseña.</p>
			{sessions === null ? (
				<p className="text-danger mt-5 text-sm" role="alert">
					No pudimos cargar tus sesiones. Recarga la página para intentarlo de nuevo.
				</p>
			) : (
				<>
					<div className="mt-2 empty:hidden">
						{notice ? (
							<p
								className="text-positive-strong text-sm outline-none"
								ref={noticeRef}
								role="status"
								tabIndex={-1}
							>
								{notice}
							</p>
						) : error && !confirmingAll ? (
							<p className="text-danger text-sm" role="alert">
								{error}
							</p>
						) : null}
					</div>
					<RowList className="mt-2">
						{visible.map((session) => {
							const Icon = /iPhone|iPad|Android/.test(session.deviceLabel) ? Smartphone : Monitor;
							const ending = pending && endingId === session.id;
							return (
								<li
									className="flex items-center gap-3 px-1 py-[13px] [overflow-wrap:anywhere] md:px-2.5"
									key={session.id}
								>
									<IconDisc icon={Icon} size={42} />
									<div className="min-w-0 flex-1">
										<h3 className="font-bold">{session.deviceLabel}</h3>
										<p className="text-ink-muted mt-0.5 text-sm" id={`session-info-${session.id}`}>
											{session.current && (
												<span className="text-positive font-semibold">Este dispositivo · </span>
											)}
											{session.remembered && "Recordado · "}
											{session.current ? (
												session.remembered ? (
													<>
														Se cierra <SessionDate now={now} value={session.expiresAt} />
													</>
												) : (
													<>
														Se cierra tras {formatCount(policy.idleHours, "hora", "horas")} sin uso
														o al cumplir 24 horas
													</>
												)
											) : (
												<>
													Última actividad{" "}
													<SessionDate now={now} value={session.lastSeenAt} activity />
												</>
											)}
										</p>
									</div>
									{session.current ? null : (
										<Button
											aria-describedby={`session-info-${session.id}`}
											aria-label={`Cerrar sesión en ${session.deviceLabel}`}
											disabled={pending}
											onClick={() => end(session)}
											variant="text"
											loading={ending}
										>
											Cerrar
										</Button>
									)}
								</li>
							);
						})}
					</RowList>
					<div className="mt-3 flex flex-wrap items-center gap-2">
						{open.length > COLLAPSED_COUNT ? (
							<Button
								aria-expanded={expanded}
								onClick={() => setExpanded((value) => !value)}
								variant="ghost"
							>
								{expanded ? "Mostrar menos" : `Mostrar las ${open.length} sesiones`}
							</Button>
						) : others.length === 0 ? (
							<p className="text-ink-muted text-sm">No hay otras sesiones abiertas.</p>
						) : null}
						{others.length > 0 ? (
							<Button
								disabled={pending}
								onClick={() => {
									setError("");
									setNotice("");
									setConfirmingAll(true);
								}}
								variant="secondary"
								size="sm"
							>
								Cerrar las demás sesiones
							</Button>
						) : null}
					</div>
				</>
			)}

			<Dialog
				description="Este dispositivo y tus aplicaciones conectadas no cambian."
				fallbackFocus={noticeRef}
				onClose={closeDialog}
				open={confirmingAll}
				title="Cerrar las demás sesiones"
				actions={
					<>
						<Button
							onClick={endOthers}
							variant="danger"
							loading={pending}
							loadingLabel="Cerrando sesiones…"
						>
							Cerrar las demás sesiones
						</Button>
						<Button disabled={pending} onClick={closeDialog} variant="secondary">
							Cancelar
						</Button>
					</>
				}
			>
				<p className="text-sm leading-6">
					{others.length === 1
						? "Se cerrará 1 sesión. Habrá que ingresar de nuevo en ese dispositivo."
						: `Se cerrarán ${others.length} sesiones. Habrá que ingresar de nuevo en esos dispositivos.`}
				</p>
				{error ? (
					<p className="text-danger mt-4 text-sm" role="alert">
						{error}
					</p>
				) : null}
			</Dialog>
		</section>
	);
}
