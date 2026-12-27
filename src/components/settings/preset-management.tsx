"use client";

import { Page } from "@/components/layout/page";
import { EmptyState } from "@/components/ui/empty-state";
import { RowList } from "@/components/ui/list-row";
import { PresetSplit } from "@/components/settings/preset-split";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react";
import { PresetEditor } from "@/components/settings/preset-editor";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/api/client";
import { foldText } from "@/lib/db/text-fold";
import {
	type PresetCatalog,
	presetRuleLabel,
	type SplitPreset,
	type SplitPresetInput,
	splitMethods,
	unavailableMembers,
} from "@/lib/split-presets";
import type { ExpenseKind } from "@/lib/types/expense-kind";
import { participantNames } from "@/lib/util/participant-names";

interface ManagementProps {
	catalog: PresetCatalog;
	kinds: ExpenseKind[];
}

type ListCheck = { message: string; attemptedName?: string };

export function PresetManagement({ catalog: loaded, kinds }: ManagementProps) {
	const router = useRouter();
	const [recovered, setRecovered] = useState<{ from: PresetCatalog; catalog: PresetCatalog }>();
	const catalog = recovered?.from === loaded ? recovered.catalog : loaded;
	const [editor, setEditor] = useState<{ preset?: SplitPreset; deleting?: boolean } | null>(null);
	const [pending, startTransition] = useTransition();
	const [checking, setChecking] = useState(false);
	const [error, setError] = useState<{ message: string; retry?: ListCheck } | null>(null);
	const [status, setStatus] = useState("");
	const [confirming, setConfirming] = useState(false);
	const dirty = useRef(false);
	const opener = useRef<HTMLElement>(null);
	const content = useRef<HTMLDivElement>(null);
	const deleteAlert = useRef<HTMLParagraphElement>(null);
	const statusRef = useRef<HTMLParagraphElement>(null);
	const current = catalog.presets.find((p) => p.id === editor?.preset?.id);
	const names = participantNames(catalog.people);

	// A retry after a lost response can confirm that the deletion already took effect.
	if (editor?.deleting && !current) {
		setEditor(null);
		setError(null);
		setStatus("La división ya no está guardada.");
	}

	function show(next: typeof editor) {
		if (pending) return;
		if (next && document.activeElement instanceof HTMLElement)
			opener.current = document.activeElement;
		dirty.current = false;
		setConfirming(false);
		setEditor(next);
		setError(null);
		setStatus("");
	}

	/** Escape, the backdrop and the close button. Only an explicit choice discards what was written. */
	function dismiss() {
		if (pending) return;
		if (dirty.current) setConfirming(true);
		else show(null);
	}

	const onEscape = useEffectEvent(() => (confirming ? setConfirming(false) : dismiss()));
	const onForcedClose = useEffectEvent((dialog: HTMLDialogElement) => {
		if (dialog.open) return;
		dialog.setAttribute("open", "");
		dismiss();
	});
	const open = Boolean(editor);
	useEffect(() => {
		const dialog = content.current?.closest("dialog");
		if (!open || !dialog) return;
		// Cancelling the key itself keeps the browser from closing the dialog on a second Escape.
		function onKeyDown(event: KeyboardEvent) {
			if (event.key !== "Escape" || event.isComposing) return;
			event.preventDefault();
			onEscape();
		}
		// A phone's Back gesture can still close it without asking. The edits are kept, so ask then.
		const onClose = () => onForcedClose(dialog);
		dialog.addEventListener("keydown", onKeyDown);
		dialog.addEventListener("close", onClose);
		return () => {
			dialog.removeEventListener("keydown", onKeyDown);
			dialog.removeEventListener("close", onClose);
		};
	}, [open]);

	useEffect(() => {
		if (error) deleteAlert.current?.focus();
	}, [error]);

	// Deleting also removes the button that opened the dialog.
	useEffect(() => {
		if (!open && opener.current) {
			if (opener.current.isConnected) opener.current.focus();
			else statusRef.current?.focus();
			opener.current = null;
		}
		if (status && document.activeElement === document.body) statusRef.current?.focus();
	}, [catalog, status, open]);

	// A full navigation during an outage can discard the form. Refresh only the list,
	// checking the original name even if the person has edited it in the meantime.
	async function checkList(check: ListCheck) {
		setChecking(true);
		const list = await apiRequest<PresetCatalog>("/api/split-presets", {
			cache: "no-store",
			signal: AbortSignal.timeout(8000),
		});
		setChecking(false);
		if (list.err || !Array.isArray(list.val?.presets)) {
			const reason =
				list.err && (list.val.httpStatus === 401 || list.val.httpStatus === 403)
					? list.val.message
					: "No se pudo consultar la lista.";
			setError({ message: `${check.message} ${reason}`, retry: check });
			return;
		}
		setRecovered({ from: loaded, catalog: list.val });
		const name = check.attemptedName;
		if (!name) {
			setError({ message: check.message });
			return;
		}
		const saved = list.val.presets.find((item) => foldText(item.name) === foldText(name));
		setError({
			message: saved
				? `Ya existe «${saved.name}». Guarda de nuevo solo si quieres crear otra división.`
				: `«${name}» no aparece en la lista actualizada. Puedes volver a guardar.`,
		});
	}

	const retry = error?.retry;
	const onCheck = retry ? () => startTransition(() => checkList(retry)) : undefined;

	function save(input?: SplitPresetInput) {
		const action = editor?.deleting ? "delete" : current ? "update" : "create";
		// Even a retry with the same name must resolve the first write before sending another.
		if (action === "create" && retry?.attemptedName) {
			onCheck?.();
			return;
		}
		setError(null);
		startTransition(async () => {
			const result = await apiRequest("/api/admin/split-presets", {
				method: "POST",
				body: JSON.stringify({ action, id: current?.id, version: current?.version, input }),
			});
			if (result.err) {
				const { code, httpStatus, message } = result.val;
				const uncertain =
					action === "create" && (code === "NETWORK_ERROR" || (httpStatus ?? 0) >= 500);
				if (uncertain)
					await checkList({
						message:
							"No pudimos confirmar si se guardó. Revisa la lista antes de volver a guardar.",
						attemptedName: input?.name,
					});
				else if (httpStatus === 409) await checkList({ message });
				else setError({ message });
				return;
			}
			setStatus(action === "delete" ? "División eliminada." : "División guardada.");
			dirty.current = false;
			setEditor(null);
			router.refresh();
		});
	}

	const createAction = (
		<Button className="max-md:w-full" onClick={() => show({})} disabled={pending}>
			<Plus aria-hidden size={19} />
			Nueva división
		</Button>
	);
	return (
		<div className="min-w-0 [overflow-wrap:anywhere]">
			<div hidden={open && !editor?.deleting}>
				<Page
					title="Divisiones guardadas"
					description={
						catalog.presets.length
							? "Para no repartir a mano cada vez. Toda la casa puede usarlas. Cambiarlas no modifica gastos anteriores."
							: undefined
					}
					back={{ href: "/settings", label: "Volver" }}
					actions={catalog.presets.length ? createAction : null}
				>
					<p
						className="text-positive-strong text-sm outline-none"
						ref={statusRef}
						role="status"
						tabIndex={-1}
					>
						{status}
					</p>
					{!catalog.presets.length ? (
						<EmptyState
							title="Aún no hay divisiones guardadas."
							description="Guarda un reparto para volver a usarlo al agregar un gasto."
							action={createAction}
						/>
					) : null}
					<RowList className="empty:hidden">
						{catalog.presets.map((preset) => {
							const { defaults } = preset;
							const missing = unavailableMembers(preset, catalog.people, names);
							const suggestions = [
								defaults.ruleKey && presetRuleLabel(catalog.rules, defaults.ruleKey),
								defaults.merchantName,
								kinds.find((k) => k.id === defaults.kindId)?.name,
								defaults.household && "toda la casa",
							].filter(Boolean);
							return (
								<li key={preset.id} className="grid gap-3 py-5">
									<div className="flex items-start justify-between gap-3">
										<div className="min-w-0">
											<h2 className="text-lg font-bold">{preset.name}</h2>
											<p className="text-ink-muted text-sm">
												{splitMethods[preset.method]}
												{suggestions.length ? ` · Sugerida para ${suggestions.join(" · ")}` : null}
											</p>
											{missing.length ? (
												<p className="text-danger mt-1 text-sm">
													Revisa las personas sin acceso ({missing.join(", ")}).
												</p>
											) : null}
										</div>
										<div className="flex">
											<Button
												aria-label={`Editar ${preset.name}`}
												variant="ghost"
												size="sm"
												className="size-11 p-0"
												onClick={() => show({ preset })}
											>
												<Pencil aria-hidden size={19} />
											</Button>
											<Button
												aria-label={`Eliminar ${preset.name}`}
												variant="ghost"
												size="sm"
												className="size-11 p-0"
												onClick={() => show({ preset, deleting: true })}
											>
												<Trash2 aria-hidden size={19} />
											</Button>
										</div>
									</div>
									<div className="max-w-[640px] min-w-0">
										<PresetSplit method={preset.method} members={preset.members} names={names} />
									</div>
								</li>
							);
						})}
					</RowList>
				</Page>
			</div>
			<Dialog
				size={editor?.deleting ? "default" : "page"}
				open={open}
				onClose={dismiss}
				title={
					editor?.deleting
						? "Eliminar división"
						: editor?.preset
							? "Editar división"
							: "Nueva división"
				}
			>
				<div ref={content}>
					{editor?.deleting ? (
						<div className="grid gap-5 text-sm">
							<p className="leading-5 text-pretty [overflow-wrap:anywhere]">
								Se eliminará «{current?.name}» y sus sugerencias. Los gastos anteriores conservarán
								sus montos.
							</p>
							{error ? (
								<p
									className="text-danger leading-5 outline-none"
									ref={deleteAlert}
									role="alert"
									tabIndex={-1}
								>
									{error.message}
								</p>
							) : null}
							<div className="flex flex-wrap justify-end gap-2">
								{onCheck ? (
									<Button variant="secondary" disabled={pending} onClick={onCheck}>
										{pending ? "Revisando…" : "Revisar lista"}
									</Button>
								) : null}
								<Button variant="secondary" disabled={pending} onClick={() => show(null)}>
									Cancelar
								</Button>
								<Button variant="danger" disabled={pending} onClick={() => save()}>
									{pending && !onCheck
										? checking
											? "Revisando…"
											: "Eliminando…"
										: "Eliminar división"}
								</Button>
							</div>
						</div>
					) : (
						<PresetEditor
							catalog={catalog}
							checking={checking}
							confirming={confirming}
							dirtyRef={dirty}
							error={error}
							kinds={kinds}
							onCheck={onCheck}
							onCancel={dismiss}
							onDiscard={() => show(null)}
							onResume={() => setConfirming(false)}
							onSave={save}
							pending={pending}
							preset={editor?.preset}
						/>
					)}
				</div>
			</Dialog>
		</div>
	);
}
