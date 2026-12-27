"use client";

import { Check, Pencil, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import type { FormEvent } from "react";
import {
	ExpenseKindIcon,
	EXPENSE_KIND_ICON_OPTIONS,
} from "@/components/expenses/expense-kind-icon";
import { Page } from "@/components/layout/page";
import { useInvalidFieldFocus } from "@/components/ui/use-invalid-field-focus";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import {
	createExpenseKind as createExpenseKindRequest,
	updateExpenseKind as updateExpenseKindRequest,
} from "@/lib/api/expense-kinds";
import type { ExpenseKindIconKey } from "@/lib/const/expense-kinds";
import type { ExpenseKind } from "@/lib/types/expense-kind";
import { cn } from "@/lib/util/cn";

interface ExpenseKindManagementProps {
	initialKinds: ExpenseKind[];
}

interface IconPickerProps {
	error?: string;
	disabled: boolean;
	onChange: (iconKey: ExpenseKindIconKey) => void;
	value: ExpenseKindIconKey;
}

function IconPicker({ error, disabled, onChange, value }: IconPickerProps) {
	return (
		<fieldset className="min-w-0" disabled={disabled}>
			<legend className="mb-2 text-[.9375rem] font-bold">Icono</legend>
			<div className="grid grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-2">
				{EXPENSE_KIND_ICON_OPTIONS.map((option) => {
					const selected = option.iconKey === value;
					return (
						<label
							className={cn(
								"has-focus-visible:outline-danger relative grid size-[52px] cursor-pointer place-items-center rounded-full has-focus-visible:outline-3 has-focus-visible:outline-offset-3",
								selected ? "bg-ink text-surface" : "bg-paper-strong hover:bg-blush",
							)}
							key={option.iconKey}
						>
							<input
								checked={selected}
								aria-describedby={error ? "icon-error" : undefined}
								title={option.label}
								className="absolute inset-0 cursor-pointer opacity-0"
								id={`kind-${option.iconKey}`}
								name="iconKey"
								onChange={() => onChange(option.iconKey)}
								type="radio"
								value={option.iconKey}
							/>
							<ExpenseKindIcon aria-hidden iconKey={option.iconKey} size={22} />
							<span className="sr-only">{option.label}</span>
						</label>
					);
				})}
			</div>
			<p className="text-ink-muted mt-3 text-sm" aria-live="polite">
				Elegido: {EXPENSE_KIND_ICON_OPTIONS.find((option) => option.iconKey === value)?.label}
			</p>
			{error ? (
				<span id="icon-error" role="alert" className="text-danger text-sm">
					{error}
				</span>
			) : null}
		</fieldset>
	);
}

function sortKinds(kinds: ExpenseKind[]): ExpenseKind[] {
	return [...kinds].sort(
		(first, second) => first.sortOrder - second.sortOrder || first.name.localeCompare(second.name),
	);
}

export function ExpenseKindManagement({ initialKinds }: ExpenseKindManagementProps) {
	const [kinds, setKinds] = useState(initialKinds);
	const [editor, setEditor] = useState<{ kind?: ExpenseKind; iconKey: ExpenseKindIconKey } | null>(
		null,
	);
	const [error, setError] = useState("");
	const [fields, setFields] = useState<Record<string, string[] | undefined>>({});
	const [notice, setNotice] = useState("");
	const [pending, startTransition] = useTransition();
	const form = useInvalidFieldFocus(pending, fields);

	function open(kind?: ExpenseKind) {
		setEditor({ kind, iconKey: kind?.iconKey ?? "other" });
		setNotice("");
		setError("");
		setFields({});
	}
	function close() {
		if (!pending) setEditor(null);
	}
	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!editor) return;
		const input = {
			name: String(new FormData(event.currentTarget).get("name") ?? ""),
			iconKey: editor.iconKey,
		};
		const kind = editor.kind;
		setError("");
		setFields({});
		startTransition(async () => {
			const result = kind
				? await updateExpenseKindRequest(kind.id, input)
				: await createExpenseKindRequest(input);
			if (result.err) {
				setError(result.val.message);
				setFields(result.val.errors ?? {});
				return;
			}
			const saved = result.val.kind;
			setKinds((items) =>
				sortKinds(
					kind ? items.map((item) => (item.id === saved.id ? saved : item)) : [...items, saved],
				),
			);
			setNotice(`Categoría “${saved.name}” ${kind ? "actualizada" : "creada"}.`);
			setEditor(null);
		});
	}
	return (
		<Page
			title="Categorías"
			back={{ href: "/settings", label: "Volver" }}
			actions={
				<Button className="max-md:w-full" onClick={() => open()}>
					<Plus size={20} aria-hidden />
					Nueva categoría
				</Button>
			}
		>
			{notice && (
				<p className="text-positive mb-3" role="status">
					{notice}
				</p>
			)}
			<ul
				aria-label={`${kinds.length} categorías`}
				className="grid grid-cols-[repeat(auto-fill,minmax(min(16.25rem,100%),1fr))] gap-x-9"
			>
				{kinds.map((kind) => (
					<li
						className="border-line @container/category flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-b py-2.5"
						key={kind.id}
					>
						<span className="bg-paper-strong grid size-[42px] shrink-0 place-items-center rounded-full">
							<ExpenseKindIcon iconKey={kind.iconKey} aria-hidden size={20} />
						</span>
						<h2 className="min-w-0 flex-1 font-bold @max-[15rem]/category:order-last @max-[15rem]/category:basis-full">
							{kind.name}
						</h2>
						<Button
							aria-label={`Editar ${kind.name}`}
							variant="ghost"
							className="ml-auto size-11 shrink-0 p-0"
							size="sm"
							onClick={() => open(kind)}
						>
							<Pencil size={19} aria-hidden />
						</Button>
					</li>
				))}
			</ul>
			<Dialog
				size="lg"
				open={!!editor}
				onClose={close}
				title={editor?.kind ? "Editar categoría" : "Nueva categoría"}
				description={
					editor?.kind
						? "El cambio se verá también en los gastos que ya usan esta categoría."
						: undefined
				}
				actions={
					<>
						<Button type="submit" form="category" loading={pending} loadingLabel="Guardando…">
							<Check size={18} aria-hidden />
							{editor?.kind ? "Guardar cambios" : "Crear categoría"}
						</Button>
						<Button variant="secondary" disabled={pending} onClick={close}>
							Cancelar
						</Button>
					</>
				}
			>
				{editor && (
					<form id="category" ref={form} className="grid min-w-0 gap-[18px]" onSubmit={submit}>
						<Field
							id="kind-name"
							data-dialog-initial-focus
							defaultValue={editor.kind?.name}
							error={fields.name?.[0]}
							label="Nombre"
							required
							maxLength={60}
							name="name"
							disabled={pending}
						/>
						<IconPicker
							error={fields.iconKey?.[0]}
							disabled={pending}
							onChange={(iconKey) => setEditor({ ...editor, iconKey })}
							value={editor.iconKey}
						/>
						{error && (
							<p role="alert" className="text-danger">
								{error}
							</p>
						)}
					</form>
				)}
			</Dialog>
		</Page>
	);
}
