"use client";

import { Copy, Link2, UserPlus } from "lucide-react";
import { type ReactNode, useRef, useState, useTransition } from "react";
import { Page, SectionHeading } from "@/components/layout/page";
import { Dialog } from "@/components/ui/dialog";
import { IconDisc, RowList } from "@/components/ui/list-row";
import { Panel } from "@/components/ui/panel";
import { focusLinkedSection } from "@/components/settings/focus-linked-section";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import { createInvitation, revokeInvitation } from "@/lib/api/households";
import { HOUSEHOLD_ROLE_LABELS, type HouseholdRole } from "@/lib/const/roles";
import type { HouseholdInvitationSummary } from "@/lib/types/household";
import { formatDateTime } from "@/lib/util/format";

interface HouseholdInvitationsProps {
	initialInvitations: HouseholdInvitationSummary[];
	children: ReactNode;
	householdName: string;
}

export function HouseholdInvitations({
	initialInvitations,
	children,
	householdName,
}: HouseholdInvitationsProps) {
	const [invitations, setInvitations] = useState(initialInvitations);
	const [role, setRole] = useState<HouseholdRole>("member");
	const [link, setLink] = useState<{ id: string; url: string } | null>(null);
	const [message, setMessage] = useState("");
	const [error, setError] = useState("");
	const [pending, startTransition] = useTransition();

	const [open, setOpen] = useState(false);
	const feedback = useRef<HTMLParagraphElement>(null);
	/** The link cannot be shown again, so Escape or a tap outside keeps it for the next opening. */
	function close() {
		if (!pending) {
			setOpen(false);
			setError("");
			setMessage("");
		}
	}
	function create() {
		setError("");
		setMessage("");
		startTransition(async () => {
			const result = await createInvitation(role);
			if (result.err) {
				setError(result.val.message);
				return;
			}
			const { token, ...summary } = result.val.invitation;
			setInvitations((current) => [summary, ...current]);
			setLink({ id: summary.id, url: `${window.location.origin}/invitations/${token}` });
		});
	}

	function revoke(id: string) {
		setError("");
		setMessage("");
		startTransition(async () => {
			const result = await revokeInvitation(id);
			if (result.err) {
				setError(result.val.message);
				return;
			}
			setInvitations((current) => current.filter((invitation) => invitation.id !== id));
			setLink((current) => (current?.id === id ? null : current));

			setMessage("La invitación fue anulada.");
			feedback.current?.focus();
		});
	}

	async function copy() {
		try {
			if (link) await navigator.clipboard.writeText(link.url);
			setMessage("Enlace copiado.");
		} catch {
			setMessage("Copia el enlace manualmente.");
		}
	}

	return (
		<Page
			title="Personas y accesos"
			back={{ href: "/settings", label: "Volver" }}
			description={`Quién participa en ${householdName}.`}
			actions={
				<Button
					className="max-md:w-full"
					id="household-invitations-title"
					ref={focusLinkedSection}
					disabled={pending}
					onClick={() => {
						setOpen(true);
						setError("");
						setMessage("");
						setRole("member");
					}}
				>
					<UserPlus aria-hidden size={19} />
					Invitar personas
				</Button>
			}
		>
			{children}
			<section className="mt-9" aria-labelledby={invitations.length ? "pending-links" : undefined}>
				{invitations.length > 0 && (
					<>
						<SectionHeading id="pending-links">Invitaciones sin usar</SectionHeading>
						<RowList className="mt-1.5">
							{invitations.map((invitation) => (
								<li
									className="flex items-center gap-3 px-1 py-[13px] md:px-2.5"
									key={invitation.id}
								>
									<IconDisc icon={Link2} size={42} />
									<div className="min-w-0 flex-1">
										<p className="font-bold">
											Enlace para {HOUSEHOLD_ROLE_LABELS[invitation.role].toLowerCase()}
										</p>
										<p className="text-ink-muted text-sm">
											Vence el {formatDateTime(invitation.expiresAt)}
										</p>
									</div>
									<Button
										aria-label="Anular invitación"
										disabled={pending}
										onClick={() => revoke(invitation.id)}
										variant="text"
									>
										Anular
									</Button>
								</li>
							))}
						</RowList>
					</>
				)}
				<p role="status" ref={feedback} tabIndex={-1} className="text-positive mt-2 empty:sr-only">
					{!open && message}
				</p>
				{!open && error && (
					<p className="text-danger" role="alert">
						{error}
					</p>
				)}
			</section>
			<Dialog
				size="lg"
				title="Invitar con un enlace"
				description="Quien lo abra puede usar su cuenta o crear una."
				open={open}
				onClose={close}
				actions={
					link ? (
						<Button
							variant="secondary"
							onClick={() => {
								setLink(null);
								close();
							}}
						>
							Listo
						</Button>
					) : (
						<>
							<Button loading={pending} loadingLabel="Creando…" onClick={create}>
								<Link2 aria-hidden size={18} />
								Crear enlace
							</Button>
							<Button disabled={pending} variant="secondary" onClick={close}>
								Cancelar
							</Button>
						</>
					)
				}
			>
				<SelectField
					disabled={pending || !!link}
					id="invitation-role"
					label="Rol"
					onChange={(event) => setRole(event.target.value === "admin" ? "admin" : "member")}
					value={role}
				>
					<option value="member">{HOUSEHOLD_ROLE_LABELS.member}</option>
					<option value="admin">{HOUSEHOLD_ROLE_LABELS.admin}</option>
				</SelectField>
				{link && (
					<Panel tone="blush" className="mt-3.5 px-[18px] py-4 md:px-[18px] md:py-4">
						<strong role="status">Enlace listo</strong>
						<code className="mt-1 mb-2.5 block font-sans text-[.9375rem] [overflow-wrap:anywhere]">
							{link.url}
						</code>
						<Button size="sm" onClick={copy}>
							<Copy size={17} aria-hidden />
							Copiar enlace
						</Button>
					</Panel>
				)}
				<p className="text-ink-muted mt-3 text-sm">
					Sirve una sola vez, durante 7 días. Compártelo solo con esa persona.
				</p>
				<p role="status" className="text-positive mt-1 text-sm">
					{message}
				</p>
				{error && (
					<p role="alert" className="text-danger text-sm">
						{error}
					</p>
				)}
			</Dialog>
		</Page>
	);
}
