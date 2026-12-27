"use client";

import { Archive, Copy, ExternalLink, Check, Pencil, Plus, X } from "lucide-react";
import { useState, useTransition } from "react";
import type { FormEvent } from "react";
import {
	ExpenseKindIcon,
	EXPENSE_KIND_ICON_OPTIONS,
} from "@/components/expenses/expense-kind-icon";
import { Page } from "@/components/layout/page";
import { Button, buttonClassName } from "@/components/ui/button";
import { FilterChips } from "@/components/ui/filter-chips";
import { Notice } from "@/components/ui/notice";
import { FormAlert } from "@/components/ui/form-alert";
import { IconDisc, RowList } from "@/components/ui/list-row";
import { useSubview } from "./use-subview";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, SelectField, TextareaField } from "@/components/ui/field";
import {
	archiveHouseholdInformation,
	createHouseholdInformation,
	updateHouseholdInformation,
} from "@/lib/api/household-information";
import type { ExpenseKindIconKey } from "@/lib/const/expense-kinds";
import type {
	HouseholdInformationFieldInput,
	HouseholdInformationInput,
	HouseholdInformationItem,
} from "@/lib/types/household-information";
import { formatDateTime } from "@/lib/util/format";

interface HouseholdInformationDirectoryProps {
	canManage: boolean;
	initialItems: HouseholdInformationItem[];
}

interface DraftField extends HouseholdInformationFieldInput {
	key: string;
}

interface DraftItem {
	customerReference: string;
	fields: DraftField[];
	iconKey: ExpenseKindIconKey;
	notes: string;
	paymentUrl: string;
	providerName: string;
	title: string;
}

const presets: readonly { iconKey: ExpenseKindIconKey; label: string; title: string }[] = [
	{ iconKey: "water", label: "Agua", title: "Agua" },
	{ iconKey: "electricity", label: "Luz", title: "Luz" },
	{ iconKey: "gas", label: "Gas", title: "Gas" },
	{ iconKey: "internet", label: "Internet", title: "Internet" },
	{ iconKey: "building", label: "Gastos comunes", title: "Gastos comunes" },
	{ iconKey: "other", label: "Otro dato", title: "" },
];

function emptyDraft(): DraftItem {
	return {
		customerReference: "",
		fields: [],
		iconKey: "water",
		notes: "",
		paymentUrl: "",
		providerName: "",
		title: "Agua",
	};
}

function draftFromItem(item: HouseholdInformationItem): DraftItem {
	return {
		customerReference: item.customerReference ?? "",
		fields: item.fields.map((field) => ({
			displayType: field.displayType,
			key: field.id,
			label: field.label,
			value: field.value,
		})),
		iconKey: item.iconKey,
		notes: item.notes ?? "",
		paymentUrl: item.paymentUrl ?? "",
		providerName: item.providerName ?? "",
		title: item.title,
	};
}

function inputFromDraft(draft: DraftItem): HouseholdInformationInput {
	return {
		customerReference: draft.customerReference,
		fields: draft.fields.map(({ displayType, label, value }) => ({ displayType, label, value })),
		iconKey: draft.iconKey,
		notes: draft.notes,
		paymentUrl: draft.paymentUrl,
		providerName: draft.providerName,
		title: draft.title,
	};
}

function HouseholdInformationForm({
	draft,
	errors,
	idPrefix,
	onChange,
}: {
	draft: DraftItem;
	errors: Record<string, string[] | undefined>;
	idPrefix: string;
	onChange: (draft: DraftItem) => void;
}) {
	function updateField(key: string, changes: Partial<DraftField>) {
		onChange({
			...draft,
			fields: draft.fields.map((field) => (field.key === key ? { ...field, ...changes } : field)),
		});
	}

	return (
		<div className="grid gap-5">
			<div>
				<p className="mb-2 text-[.9375rem] font-bold">Comenzar con</p>
				<FilterChips
					label="Comenzar con"
					value={draft.iconKey}
					options={presets.map(({ iconKey, label }) => ({ value: iconKey, label }))}
					onChange={(key) => {
						const preset = presets.find((p) => p.iconKey === key)!;
						onChange({ ...draft, iconKey: preset.iconKey, title: preset.title || draft.title });
					}}
				/>
			</div>
			<div className="grid min-w-0 gap-3">
				<Field
					error={errors.title?.[0]}
					id={`${idPrefix}-title`}
					label="Nombre"
					maxLength={80}
					onChange={(event) => onChange({ ...draft, title: event.target.value })}
					required
					value={draft.title}
				/>

				<Field
					error={errors.providerName?.[0]}
					id={`${idPrefix}-provider`}
					label="Empresa o proveedor"
					maxLength={120}
					onChange={(event) => onChange({ ...draft, providerName: event.target.value })}

					value={draft.providerName}
				/>
				<Field
					error={errors.customerReference?.[0]}
					id={`${idPrefix}-reference`}
					label="Nº de cliente o referencia"
					maxLength={120}
					onChange={(event) => onChange({ ...draft, customerReference: event.target.value })}
					value={draft.customerReference}
				/>
				<Field
					autoCapitalize="none"
					error={errors.paymentUrl?.[0]}
					id={`${idPrefix}-payment-url`}
					label="Sitio de pago"
					onChange={(event) => onChange({ ...draft, paymentUrl: event.target.value })}

					type="url"
					value={draft.paymentUrl}
				/>
				<TextareaField
					error={errors.notes?.[0]}
					id={`${idPrefix}-notes`}
					label="Notas"
					maxLength={2000}
					onChange={(event) => onChange({ ...draft, notes: event.target.value })}
					rows={1}
					className="min-h-[26px]"
					placeholder="Horarios, instrucciones o información útil"
					hint="No guardes contraseñas aquí."
					value={draft.notes}
				/>
				<SelectField
					error={errors.iconKey?.[0]}
					id={`${idPrefix}-icon`}
					label="Icono"
					onChange={(event) =>
						onChange({ ...draft, iconKey: event.target.value as ExpenseKindIconKey })
					}
					value={draft.iconKey}
				>
					{EXPENSE_KIND_ICON_OPTIONS.map((option) => (
						<option key={option.iconKey} value={option.iconKey}>
							{option.label}
						</option>
					))}
				</SelectField>
			</div>
			<section className="grid min-w-0 gap-1.5">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<h2 className="font-bold">Más campos</h2>
					<Button
						disabled={draft.fields.length >= 12}
						onClick={() =>
							onChange({
								...draft,
								fields: [
									...draft.fields,
									{ displayType: "text", key: crypto.randomUUID(), label: "", value: "" },
								],
							})
						}
						type="button"
						variant="text"
					>
						<Plus aria-hidden size={15} /> Agregar campo
					</Button>
				</div>
				{errors.fields?.[0] ? <p className="text-danger text-sm">{errors.fields[0]}</p> : null}
				{draft.fields.length ? (
					<div className="grid gap-3">
						{draft.fields.map((field, index) => (
							<div
								className="grid min-w-0 grid-cols-2 items-center gap-3 max-[320px]:grid-cols-1 sm:grid-cols-[1fr_0.8fr_1fr_auto]"
								key={field.key}
							>
								<Field
									id={`${idPrefix}-field-label-${field.key}`}
									label={`Etiqueta ${index + 1}`}
									maxLength={60}
									required
									onChange={(event) => updateField(field.key, { label: event.target.value })}
									value={field.label}
								/>
								<SelectField
									id={`${idPrefix}-field-type-${field.key}`}
									label="Tipo"
									onChange={(event) =>
										updateField(field.key, {
											displayType: event.target.value === "link" ? "link" : "text",
										})
									}
									value={field.displayType}
								>
									<option value="text">Texto</option>
									<option value="link">Enlace</option>
								</SelectField>
								<Field
									id={`${idPrefix}-field-value-${field.key}`}
									label="Valor"
									maxLength={500}
									required
									onChange={(event) => updateField(field.key, { value: event.target.value })}
									type={field.displayType === "link" ? "url" : "text"}
									value={field.value}
								/>
								<Button
									aria-label={`Eliminar campo ${index + 1}`}
									className="size-11 justify-self-end p-0"
									size="sm"
									onClick={() =>
										onChange({
											...draft,
											fields: draft.fields.filter(({ key }) => key !== field.key),
										})
									}
									type="button"
									variant="ghost"
								>
									<X aria-hidden size={17} />
								</Button>
							</div>
						))}
					</div>
				) : null}
			</section>
		</div>
	);
}

export function HouseholdInformationDirectory({
	canManage,
	initialItems,
}: HouseholdInformationDirectoryProps) {
	const [items, setItems] = useState(initialItems);
	const [draft, setDraft] = useState<DraftItem>(emptyDraft);
	const [editingItem, setEditingItem] = useState<HouseholdInformationItem | null>(null);
	const [archivingItem, setArchivingItem] = useState<HouseholdInformationItem | null>(null);
	const [editorOpen, setEditorOpen] = useState(false);
	const [formError, setFormError] = useState("");
	const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});
	const [notice, setNotice] = useState("");
	const [pending, startTransition] = useTransition();

	const remember = useSubview(editorOpen, () => {
		if (!pending) closeEditor();
	});
	function openCreator() {
		remember("add-data");
		setEditingItem(null);
		setDraft(emptyDraft());
		setFormError("");
		setFieldErrors({});
		setEditorOpen(true);
	}

	function openEditor(item: HouseholdInformationItem) {
		remember("edit-" + item.id);
		setEditingItem(item);
		setDraft(draftFromItem(item));
		setFormError("");
		setFieldErrors({});
		setEditorOpen(true);
	}

	function closeEditor() {
		setEditorOpen(false);
		setEditingItem(null);
		setFormError("");
		setFieldErrors({});
	}

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setFormError("");
		setFieldErrors({});
		setNotice("");
		startTransition(async () => {
			const input = inputFromDraft(draft);
			const result = editingItem
				? await updateHouseholdInformation(editingItem.id, input)
				: await createHouseholdInformation(input);
			if (result.err) {
				setFormError(result.val.message);
				setFieldErrors(result.val.errors ?? {});
				requestAnimationFrame(() =>
					document
						.querySelector<HTMLElement>('form [aria-invalid="true"],form [role="alert"]')
						?.focus(),
				);
				return;
			}
			setItems((current) =>
				editingItem
					? current.map((item) => (item.id === result.val.item.id ? result.val.item : item))
					: [...current, result.val.item],
			);
			setNotice(
				editingItem
					? `“${result.val.item.title}” fue actualizado.`
					: `“${result.val.item.title}” fue agregado a la casa.`,
			);
			closeEditor();
		});
	}

	function confirmArchive() {
		if (!archivingItem) return;
		setFormError("");
		setNotice("");
		startTransition(async () => {
			const result = await archiveHouseholdInformation(archivingItem.id);
			if (result.err) {
				setFormError(result.val.message);
				setArchivingItem(null);
				return;
			}
			setItems((current) => current.filter(({ id }) => id !== archivingItem.id));
			setNotice(`“${archivingItem.title}” fue archivado.`);
			setArchivingItem(null);
		});
	}

	async function copyReference(item: HouseholdInformationItem) {
		if (!item.customerReference) return;
		try {
			await navigator.clipboard.writeText(item.customerReference);
			setNotice(`Referencia de “${item.title}” copiada.`);
		} catch {
			setNotice("No pudimos copiar la referencia. Puedes seleccionarla manualmente.");
		}
	}

	if (editorOpen && canManage)
		return (
			<Page
				width={680}
				title={editingItem ? "Editar dato" : "Agregar dato"}
				back={{
					label: "Volver",
					onClick: () => {
						if (!pending) closeEditor();
					},
				}}
			>
				<form aria-label={editingItem ? "Editar dato" : "Agregar dato"} onSubmit={submit}>
					<fieldset disabled={pending} className="min-w-0">
						<HouseholdInformationForm
							draft={draft}
							errors={fieldErrors}
							idPrefix={editingItem ? "edit-household" : "create-household"}
							onChange={setDraft}
						/>
						<p className="text-ink-muted mt-3 text-sm">
							Todas las personas de la casa podrán ver estos datos.
						</p>
						{formError && (
							<p role="alert" tabIndex={-1} className="text-danger mt-3">
								{formError}
							</p>
						)}
						<div className="mt-5 flex flex-wrap gap-3">
							<Button type="submit" loading={pending} loadingLabel="Guardando…">
								<Check aria-hidden size={18} /> Guardar dato
							</Button>
							<Button onClick={closeEditor} variant="secondary">
								Cancelar
							</Button>
						</div>
					</fieldset>
				</form>
			</Page>
		);
	const add = canManage && (
		<Button id="add-data" className="max-md:w-full" onClick={openCreator}>
			<Plus aria-hidden size={18} />
			Agregar dato
		</Button>
	);
	return (
		<Page
			title="Datos de la casa"
			back={{ label: "Volver", href: "/household" }}
			description="Referencias y enlaces de pago que usan todos."
			actions={items.length ? add : null}
		>
			{formError && <FormAlert>{formError}</FormAlert>}
			{notice && (
				<Notice className="mb-4" tone="success" role="status">
					{notice}
				</Notice>
			)}
			{items.length ? (
				<RowList>
					{items.map((item) => (
						<li
							key={item.id}
							className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 py-4 [overflow-wrap:anywhere] md:grid-cols-[auto_minmax(0,1fr)_auto]"
						>
							<IconDisc size={46}>
								<ExpenseKindIcon iconKey={item.iconKey} size={22} />
							</IconDisc>
							<div>
								<h2 className="text-[1.0625rem] font-bold">{item.title}</h2>
								{item.providerName && <p className="text-ink-muted">{item.providerName}</p>}
								<dl className="[&_dt]:text-ink-muted mt-2.5 grid max-w-[440px] grid-cols-[fit-content(45%)_minmax(0,1fr)] gap-x-5 gap-y-[9px] text-[.9375rem] max-[340px]:grid-cols-1 [&_dd]:font-semibold [&_dd]:tabular-nums">
									{item.customerReference && (
										<>
											<dt>N.º de cliente</dt>
											<dd>{item.customerReference}</dd>
										</>
									)}
									{item.fields.map((field) => (
										<div className="contents" key={field.id}>
											<dt>{field.label}</dt>
											<dd>
												{field.displayType === "link" ? (
													<a
														className="hover:text-accent-strong inline-flex min-h-11 items-center gap-2 underline"
														href={field.value}
														target="_blank"
														rel="noreferrer"
													>
														{field.value}
														<ExternalLink aria-hidden size={16} />
													</a>
												) : (
													field.value
												)}
											</dd>
										</div>
									))}
								</dl>
								{item.notes && <p className="mt-2 whitespace-pre-wrap">{item.notes}</p>}
								{item.paymentUrl && (
									<a
										href={item.paymentUrl}
										target="_blank"
										rel="noreferrer"
										className={buttonClassName({ variant: "text", className: "mt-1.5" })}
									>
										<ExternalLink size={17} aria-hidden />
										Ir a pagar
									</a>
								)}
								<p className="text-ink-muted mt-2 text-sm">
									Actualizado {formatDateTime(item.updatedAt)} por {item.updatedByName}
								</p>
							</div>
							<div className="col-start-2 flex flex-wrap md:col-start-3">
								{item.customerReference && (
									<Button
										size="sm"
										variant="ghost"
										className="size-11 p-0"
										aria-label={`Copiar referencia de ${item.title}`}
										onClick={() => copyReference(item)}
									>
										<Copy aria-hidden size={19} />
									</Button>
								)}
								{canManage && (
									<>
										<Button
											id={"edit-" + item.id}
											variant="ghost"
											size="sm"
											className="size-11 p-0"
											aria-label={`Editar ${item.title}`}
											onClick={() => openEditor(item)}
										>
											<Pencil aria-hidden size={19} />
										</Button>
										<Button
											variant="ghost"
											size="sm"
											className="size-11 p-0"
											aria-label={`Archivar ${item.title}`}
											onClick={() => setArchivingItem(item)}
										>
											<Archive aria-hidden size={19} />
										</Button>
									</>
								)}
							</div>
						</li>
					))}
				</RowList>
			) : (
				<EmptyState
					illustration="llave"
					title="Aún no hay datos de la casa"
					description={
						canManage
							? "Agrega referencias y enlaces de pago para que todos puedan encontrarlos."
							: "Quienes administran la casa pueden agregar referencias y enlaces."
					}
					action={add}
				/>
			)}
			<Dialog
				title="Archivar dato"
				open={Boolean(archivingItem)}
				onClose={() => {
					if (!pending) setArchivingItem(null);
				}}
				actions={
					<>
						<Button
							variant="danger"
							loading={pending}
							loadingLabel="Archivando…"
							onClick={confirmArchive}
						>
							<Archive aria-hidden size={17} />
							Archivar dato
						</Button>
						<Button variant="secondary" disabled={pending} onClick={() => setArchivingItem(null)}>
							Cancelar
						</Button>
					</>
				}
			>
				“{archivingItem?.title}” dejará de aparecer para todos los integrantes. Su información se
				conservará.
			</Dialog>
		</Page>
	);
}
