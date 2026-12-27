"use client";

import { Check, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useUnsavedDraft } from "@/components/expenses/draft-unsaved";
import { DuplicateDialog, useDuplicateReview } from "@/components/expenses/review/duplicate-review";
import { ReviewTaps, useConfirmationGesture } from "@/components/ui/use-confirmation-gesture";
import { Button, ButtonLink } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { ChoiceField } from "@/components/ui/choice-field";
import { Notice } from "@/components/ui/notice";
import { Dialog } from "@/components/ui/dialog";
import { discardDraft, publishDraft, setDraftVisibility } from "@/lib/api/expense-drafts";
import {
	type ExpenseDraft,
	type ExpenseDraftApiError,
	expenseDraftPath,
} from "@/lib/types/expense-draft";

interface DraftActionsProps {
	draft: Pick<
		ExpenseDraft,
		"canDiscard" | "creatorName" | "id" | "isCreator" | "version" | "visibility"
	>;
	householdName: string;
	ready: boolean;
	sendEmail: boolean;
}

/**
 * Every action names the version on screen. If someone changed the draft meanwhile, nothing
 * happens and the page shows the current version so the person decides again.
 */
export function DraftActions({ draft, householdName, ready, sendEmail }: DraftActionsProps) {
	const router = useRouter();
	const revision = `${draft.id}:${draft.version}`;
	const [discarding, setDiscarding] = useState<string | null>(null);
	const [action, setAction] = useState<"discard" | "publish" | "share" | null>(null);
	const [error, setError] = useState<ExpenseDraftApiError | null>(null);
	const [announcement, setAnnouncement] = useState("");
	const [pending, startTransition] = useTransition();
	const duplicates = useDuplicateReview();
	const trigger = useConfirmationGesture();
	const shared = draft.visibility === "household";
	const unsaved = useUnsavedDraft(draft.id);

	// A page refresh can replace the draft underneath an open dialog, or while
	// an earlier publication request is still looking for similar purchases.
	const publishing = duplicates.reviewedContent;
	if (
		(discarding && (discarding !== revision || !draft.canDiscard || unsaved)) ||
		(publishing && (publishing !== revision || !ready || unsaved))
	) {
		setDiscarding(null);
		duplicates.close();
		setError({ message: "El borrador cambió. Revísalo otra vez antes de continuar." });
	}

	function fail(failure: ExpenseDraftApiError) {
		setError(
			failure.code === "DRAFT_VERSION_CONFLICT"
				? {
						...failure,
						message: `${failure.draft?.updatedByName ?? "Alguien"} cambió el borrador mientras lo revisabas. Esta es la versión actual: revísala antes de continuar.`,
					}
				: failure,
		);
		// Publishing can also fail because of something outside the draft, such as a deleted category.
		router.refresh();
	}

	function run(name: "discard" | "publish" | "share", operation: () => Promise<void>) {
		setAction(name);
		setError(null);
		setAnnouncement("");
		startTransition(operation);
	}

	function publish() {
		run("publish", async () => {
			const { acknowledgedDuplicates } = duplicates.begin(revision);
			const result = await publishDraft(draft.id, draft.version, acknowledgedDuplicates);
			if (result.err) {
				if (duplicates.handle(result.val)) return;
				// The page underneath shows the draft as it is now, next to what went wrong.
				duplicates.close();
				return fail(result.val);
			}
			duplicates.close();
			// A closed draft can be replayed after deletion. Its page explains what happened.
			if (result.val.expense) router.replace(`/expenses/${result.val.expenseId}`);
			router.refresh();
		});
	}

	function toggleShared() {
		run("share", async () => {
			const result = await setDraftVisibility(
				draft.id,
				shared ? "private" : "household",
				draft.version,
			);
			if (result.err) return fail(result.val);
			setAnnouncement(
				shared ? "El borrador volvió a ser privado." : "Compartiste el borrador con la casa.",
			);
			router.refresh();
		});
	}

	function discard() {
		run("discard", async () => {
			const result = await discardDraft(draft.id, draft.version);
			if (result.err) {
				setDiscarding(null);
				return fail(result.val);
			}
			router.replace("/expenses/drafts");
			router.refresh();
		});
	}

	if (unsaved) {
		return (
			<section className="bg-peach grid gap-3 rounded-2xl p-5">
				<h2 className="font-semibold">Tienes cambios sin guardar en esta pestaña</h2>
				<p className="text-ink-muted text-sm leading-6">
					Aquí ves la versión guardada. Revisa tus cambios antes de publicar, compartir o descartar
					el borrador. Se perderán si recargas o cierras la pestaña.
				</p>
				<Link
					className="text-accent-strong inline-flex min-h-11 items-center font-semibold underline"
					href={`${expenseDraftPath(draft.id)}/edit`}
				>
					Retomar mis cambios
				</Link>
			</section>
		);
	}
	return (
		<>
			<div className="min-w-0">
				<Panel role="region" aria-labelledby="publish-title">
					<h2
						className="font-display text-[1.5625rem] leading-[1.08] md:text-[1.75rem]"
						id="publish-title"
					>
						{ready ? "Listo para publicar" : "Todavía no se puede publicar"}
					</h2>
					<p className="text-ink-muted mt-4 text-[.9375rem] leading-[1.45]">
						{ready
							? `Si hay una compra parecida, te preguntaremos antes de publicar. Al publicar, el gasto se sumará a los saldos de la casa. ${
									sendEmail
										? "Avisaremos a quienes participan y tienen el correo verificado."
										: "No enviaremos avisos por correo."
								}`
							: "Completa lo que falta y vuelve a revisarlo. Nada se suma a los saldos hasta entonces."}
					</p>
					{error ? (
						<Notice tone="danger" className="mt-4" role="alert">
							{error.message}{" "}
							{error.expenseId ? (
								<Link className="font-semibold underline" href={expenseDraftPath(draft.id)}>
									Ver el gasto
								</Link>
							) : null}
						</Notice>
					) : null}
					{ready ? (
						// Not `disabled`, so closing the review returns keyboard focus here.
						<Button
							aria-disabled={pending}
							className="mt-4 w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-55"
							onClick={(event) => {
								trigger.remember(event);
								if (!pending) publish();
							}}
						>
							<Check aria-hidden size={17} />
							{pending && action === "publish" ? "Publicando gasto…" : "Publicar gasto"}
						</Button>
					) : (
						<ButtonLink className="mt-4 w-full" href={`${expenseDraftPath(draft.id)}/edit`}>
							<Pencil aria-hidden size={17} />
							Completar borrador
						</ButtonLink>
					)}
					{ready && (
						<ButtonLink
							className="mt-4 w-full"
							variant="secondary"
							href={`${expenseDraftPath(draft.id)}/edit`}
						>
							<Pencil aria-hidden size={17} />
							Editar
						</ButtonLink>
					)}
				</Panel>
				<section aria-label="Visibilidad" className="border-line mt-5 border-y py-1">
					{draft.isCreator ? (
						<ChoiceField
							id="share-draft"
							label="Compartir con la casa"
							type="switch"
							checked={shared}
							disabled={pending}
							onChange={toggleShared}
							hint={
								shared
									? `Todas las personas de ${householdName} pueden verlo, editarlo y publicarlo.`
									: `Ahora solo tú lo ves. Si lo compartes, todas las personas de ${householdName} podrán verlo, editarlo y publicarlo.`
							}
						/>
					) : (
						<p className="text-ink-muted py-2 text-sm">
							{draft.creatorName} lo compartió. Puedes editarlo y publicarlo.
						</p>
					)}
					<p aria-live="polite" className="sr-only" role="status">
						{announcement}
					</p>
				</section>

				{draft.canDiscard ? (
					<div className="mt-2">
						<Button
							className="text-danger-strong"
							disabled={pending}
							onClick={(event) => {
								trigger.remember(event);
								setDiscarding(revision);
							}}
							variant="text"
						>
							<Trash2 aria-hidden size={16} /> Descartar borrador
						</Button>
					</div>
				) : null}
			</div>

			<ReviewTaps value={trigger.lastTap}>
				<DuplicateDialog
					{...duplicates.dialog}
					action="publish"
					onClose={duplicates.close}
					onConfirm={() => {
						duplicates.acknowledge();
						publish();
					}}
					pending={pending}
				/>
			</ReviewTaps>
			<Dialog
				description={
					shared
						? "Se borrarán sus datos y su comprobante para todas las personas de la casa. No se puede deshacer."
						: "Se borrarán sus datos y su comprobante. No se puede deshacer."
				}
				onClose={() => {
					if (!pending) setDiscarding(null);
				}}
				open={discarding === revision}
				title="¿Descartar este borrador?"
			>
				<div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
					<Button disabled={pending} onClick={() => setDiscarding(null)} variant="secondary">
						Conservar borrador
					</Button>
					<Button
						disabled={pending}
						onPointerDown={trigger.onPointerDown}
						onClick={(event) => {
							if (trigger.accept(event)) discard();
						}}
						variant="danger"
					>
						{pending && action === "discard" ? "Descartando…" : "Descartar"}
					</Button>
				</div>
			</Dialog>
		</>
	);
}
