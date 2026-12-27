"use client";

import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { memo, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Field } from "@/components/ui/field";
import { ProductDetails } from "@/components/expenses/product-details";
import { MoneyInput } from "@/components/ui/money-input";
import type { Participant } from "@/lib/types/participant";
import type { DraftItem } from "@/lib/types/expense-draft";
import { cn } from "@/lib/util/cn";
import { summarizeProduct } from "@/lib/util/product-measure";
import {
	amountFieldId,
	describeProblems,
	firstUnreadableDetail,
	isBlankLine,
	isCharge,
	lineProblems,
	linePrice,
	PRODUCT_AMOUNTS,
	type UnreadableAmounts,
	withLineAmounts,
} from "@/lib/util/receipt-lines";

interface ReceiptLineRowProps {
	detailsOpen: boolean;
	participants: Participant[];
	defaultIds: string[];
	/** It was reported as unfinished. Its message stays in place until the next check. */
	flagged: boolean;
	item: DraftItem;
	number: number;
	/** The person left one of its amounts. */
	onAmountLeft: (id: string) => void;
	onDetails: (id: string, open: boolean) => void;
	onEdit: (id: string, change: (item: DraftItem) => DraftItem) => void;
	onPeople: (id: string, button: HTMLElement) => void;
	onRemove: (id: string) => void;
	onSelect: (id: string, selected: boolean, range: boolean) => void;
	onUnreadable: (field: string, text: string | undefined) => void;
	peopleNames: string;
	peopleSummary: string;
	pickerOpen: boolean;
	selecting: boolean;
	selected: boolean;
	/** Describes what Enter does on a chosen line. */
	selectionHintId: string;
	unreadable?: UnreadableAmounts;
}

/** A long receipt has hundreds of controls, so only the line being changed renders again. */
export const ReceiptLineRow = memo(function ReceiptLineRow({
	detailsOpen,
	participants,
	defaultIds,
	flagged,
	item,
	number,
	onAmountLeft,
	onDetails,
	onEdit,
	onPeople,
	onRemove,
	onSelect,
	onUnreadable,
	peopleNames,
	peopleSummary,
	pickerOpen,
	selected,
	selecting,
	selectionHintId,
	unreadable = {},
}: ReceiptLineRowProps) {
	const id = item.id!;
	const recipients = participants.filter((person) =>
		(item.participantIds ?? defaultIds).includes(person.id),
	);
	const charge = isCharge(item);
	const name = `${charge ? "cargo" : "producto"} ${number}`;
	const priceId = amountFieldId(id, "price");
	const discountId = amountFieldId(id, "discount");
	const unreadableDiscount = unreadable[discountId];
	const unreadablePrice = unreadable[priceId];
	const problems = lineProblems(item, unreadable);
	const problemId = `problema-${id}`;
	const detailsId = `detalles-${id}`;
	// Closing them would hide an amount that still has to be corrected.
	const invalidDetail = firstUnreadableDetail(id, unreadable);
	const showDetails = (detailsOpen || invalidDetail !== undefined) && !charge;
	function closeDetails() {
		if (invalidDetail) document.getElementById(amountFieldId(id, invalidDetail))?.focus();
		else {
			setEditingDiscount(false);
			onDetails(id, false);
		}
	}
	const details = charge ? "" : summarizeProduct(item.product);
	const describedBy = flagged ? problemId : undefined;
	const price = linePrice(item);
	const discount = item.lineDiscountMinor ?? null;
	// Editing an existing discount down to an empty value must leave the field in place.
	const [editingDiscount, setEditingDiscount] = useState(false);
	// Calculate each preview from the amounts before typing. Erasing the preview
	// must keep missing answers missing, even when no net was supplied.
	const beforeEdit = useRef<{ field: "price" | "discount"; item: DraftItem } | null>(null);
	function leaveAmount() {
		beforeEdit.current = null;
		onAmountLeft(id);
	}
	function changeAmount(field: "price" | "discount", next: number | null, text?: string) {
		// Focus can move in a background tab without a second blur on the old field.
		if (beforeEdit.current?.field !== field) beforeEdit.current = { field, item };
		const { originalAmountMinor, lineDiscountMinor, netAmountMinor } = beforeEdit.current.item;
		onUnreadable(amountFieldId(id, field), text);
		onEdit(id, (line) => {
			const source = { ...line, originalAmountMinor, lineDiscountMinor, netAmountMinor };
			return field === "price"
				? withLineAmounts(source, next, source.lineDiscountMinor ?? null)
				: withLineAmounts(source, linePrice(source), next);
		});
	}
	return (
		<li
			className={cn(
				"border-line min-w-0 border-t py-2.5 transition-colors",
				selected && "bg-blush",
			)}
			data-line={id}
		>
			<div className="grid min-w-0 grid-cols-[minmax(0,2fr)_minmax(5.75rem,1fr)_2.75rem] items-center gap-2 @max-[19rem]:grid-cols-[minmax(0,1fr)_2.75rem]">
				<Field
					id={`label-${id}`}
					label={charge ? "Cargo" : "Producto"}
					aria-describedby={describedBy}
					error={flagged && problems.includes("label") ? "Falta el nombre." : undefined}
					aria-label={`Nombre del ${name}`}
					autoComplete="off"
					className="scroll-mt-28"
					data-cell="label"
					enterKeyHint="next"
					maxLength={200}
					onChange={(event) => onEdit(id, (line) => ({ ...line, label: event.target.value }))}
					placeholder={charge ? "Ej. Despacho" : "Ej. Leche"}
					title={item.label}
					value={item.label}
				/>
				<div className="min-w-0 @max-[19rem]:col-span-full @max-[19rem]:row-start-2">
					<MoneyInput
						groupDigits
						id={priceId}
						label="Precio"
						aria-describedby={describedBy}
						error={flagged && problems.includes("price") ? "Revisa el precio." : undefined}
						aria-label={`Precio del ${name}`}
						className="min-h-[26px] scroll-mt-28 text-left text-[1.0625rem] font-[650]"
						data-cell="price"
						enterKeyHint="next"
						onBlur={leaveAmount}
						onValueChange={(next, text) => changeAmount("price", next, text)}
						placeholder="0"
						unreadable={unreadablePrice}
						value={price}
					/>
				</div>
				<button
					aria-label={`Quitar ${name}${item.label ? `: ${item.label}` : ""}`}
					className="hover:bg-paper-strong grid size-11 scroll-mt-28 place-items-center rounded-full"
					data-cell="remove"
					onClick={() => onRemove(id)}
					title="Quitar"
					type="button"
				>
					<X aria-hidden size={19} />
				</button>
			</div>
			<div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-1">
				<button
					aria-expanded={pickerOpen}
					aria-haspopup="dialog"
					aria-label={`Personas del ${name}: ${peopleNames}`}
					className={cn(
						"flex min-h-11 min-w-0 scroll-mt-28 items-center gap-1.5 text-left text-[.9375rem] font-bold hover:underline",
						flagged && problems.includes("people") && "text-danger",
					)}
					data-cell="people"
					onClick={(event) => onPeople(id, event.currentTarget)}
					title={peopleNames}
					type="button"
				>
					<span className="flex shrink-0 -space-x-0.5 pr-1">
						{recipients.slice(0, 3).map((p) => (
							<Avatar
								key={p.id}
								name={p.name}
								participantId={p.id}
								size={28}
								className="ring-paper ring-2"
							/>
						))}
					</span>
					<span className="min-w-0 [overflow-wrap:anywhere]">{peopleSummary}</span>
					<ChevronDown aria-hidden size={16} />
				</button>
				{!charge && (
					<button
						aria-controls={showDetails ? detailsId : undefined}
						aria-expanded={showDetails}
						aria-label={`Detalles del ${name}${details ? `: ${details}` : ""}. Cantidad y descuento`}
						className={cn(
							"flex min-h-11 min-w-0 scroll-mt-28 items-center gap-1.5 text-left text-[.9375rem] font-bold hover:underline",
							flagged && problems.includes("product") && "text-danger",
						)}
						data-details-button
						onClick={() => (showDetails ? closeDetails() : onDetails(id, true))}
						type="button"
					>
						<SlidersHorizontal aria-hidden size={17} />
						Cantidad y descuento
					</button>
				)}
				{selecting && (
					<label className="relative ml-auto grid size-11 cursor-pointer place-items-center">
						<input
							aria-describedby={selected ? selectionHintId : undefined}
							aria-label={`Seleccionar ${name}${item.label ? `: ${item.label}` : ""}`}
							checked={selected}
							className="accent-ink size-5 cursor-pointer scroll-mt-28"
							data-cell="select"
							disabled={isBlankLine(item, unreadable)}
							onChange={(event) =>
								onSelect(id, event.target.checked, (event.nativeEvent as MouseEvent).shiftKey)
							}
							type="checkbox"
						/>
					</label>
				)}
			</div>
			<div
				hidden={
					!charge &&
					!showDetails &&
					!editingDiscount &&
					!discount &&
					!unreadableDiscount &&
					!problems.includes("discount")
				}
				className="my-2"
			>
				<MoneyInput
					groupDigits
					id={discountId}
					label="Descuento"
					aria-describedby={describedBy}
					error={
						problems.includes("discount") && (flagged || unreadableDiscount === undefined)
							? "Revisa el descuento."
							: undefined
					}
					aria-label={`Descuento del ${name}`}
					className="min-h-[26px] scroll-mt-28 text-left text-[1.0625rem] font-[650]"
					data-cell="discount"
					onFocus={() => setEditingDiscount(true)}
					discount
					enterKeyHint="next"
					onBlur={leaveAmount}
					onValueChange={(next, text) => changeAmount("discount", next, text)}
					placeholder="0"
					unreadable={unreadableDiscount}
					value={discount}
				/>
			</div>
			{flagged ? (
				<p
					className={cn(
						"px-2 pb-1.5 text-sm leading-5",
						problems.length ? "text-danger" : "text-positive-strong",
					)}
					id={problemId}
				>
					{problems.length ? describeProblems(item, unreadable) : "Corregida."}
				</p>
			) : null}
			{details && !showDetails ? (
				<p
					aria-hidden
					className="text-ink-muted truncate px-2 pt-0.5 pb-1 text-sm leading-5"
					title={details}
				>
					{details}
				</p>
			) : null}
			{showDetails ? (
				<ProductDetails
					flagged={flagged}
					id={detailsId}
					item={item}
					name={name}
					onChange={(product) => onEdit(id, (line) => ({ ...line, product }))}
					onClose={closeDetails}
					onRemove={() => {
						for (const field of PRODUCT_AMOUNTS) onUnreadable(amountFieldId(id, field), undefined);
						onEdit(id, (line) => ({ ...line, product: null }));
						onDetails(id, false);
					}}
					onUnreadable={onUnreadable}
					unreadable={unreadable}
				/>
			) : null}
		</li>
	);
});
