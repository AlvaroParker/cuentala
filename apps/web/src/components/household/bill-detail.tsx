"use client";

import Link from "next/link";
import { ExternalLink, Paperclip, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AttachmentInput } from "@/components/ui/attachment-input";
import { Button } from "@/components/ui/button";
import { HeroAmount } from "@/components/ui/panel";
import { MoneyInput } from "@/components/ui/money-input";
import { MonthStepper } from "@/components/ui/month-stepper";
import { BRAND } from "@/lib/const/brand";
import { parseClpAmount } from "@/lib/util/clp-input";
import { Skeleton } from "@/components/ui/skeleton";
import { monthLabel, shortDate } from "./bill-display";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { apiRequest } from "@/lib/api/client";
import type { AppliedNotice } from "@/lib/types/bill-observations";
import { RECEIPT_CONTENT_TYPES } from "@/lib/const/receipts";
import type { BillCandidates, BillChange, MonthlyBill } from "@/lib/types/household-bills";
import { formatExpenseDate, formatMoney } from "@/lib/util/format";
import { santiagoDate } from "@/lib/types/household-bills";
import { expenseDraftPath } from "@/lib/types/expense-draft";
import {
	BillChargeDetail,
	BillDraftDetail,
	BillProposalDetail,
	disclosure,
	textLink,
} from "./bill-proposal";

const path = "/api/household-bills";

const pageButton = "aria-disabled:cursor-not-allowed aria-disabled:opacity-55";

function Candidates({
	bill,
	names,
	link,
	cancel,
}: {
	cancel: () => void;
	bill: MonthlyBill;
	names: ReadonlyMap<string, string>;
	link: (id: string, version: number) => void;
}) {
	const [query, setQuery] = useState({
		month: bill.paidOn?.slice(0, 7) ?? bill.month,
		page: 1,
		paging: false,
	});
	const status = useRef<HTMLParagraphElement>(null);
	const [attempt, setAttempt] = useState(0);
	const [loaded, setLoaded] = useState<{
		month: string;
		page: number;
		result: BillCandidates;
	} | null>(null);
	const [error, setError] = useState("");
	const { month, page } = query;
	const [choosing, setChoosing] = useState(false);
	function step(delta: number) {
		const date = new Date(month + "-01T00:00:00Z");
		date.setUTCMonth(date.getUTCMonth() + delta);
		move(date.toISOString().slice(0, 7), 1);
	}
	useEffect(() => {
		const controller = new AbortController();
		const params = new URLSearchParams({
			month: bill.month,
			ruleId: bill.ruleId,
			expenseMonth: month,
			page: String(page),
		});
		apiRequest<BillCandidates>(path + "/candidates?" + params, { signal: controller.signal }).then(
			(response) => {
				if (controller.signal.aborted) return;
				if (response.err) setError(response.val.message);
				else setLoaded({ month, page, result: response.val });
			},
		);
		return () => controller.abort();
	}, [month, page, attempt, bill.month, bill.ruleId]);
	// The previous page stays in place while the next one loads, so the pagination buttons
	// and keyboard focus keep their place, and a failure can still go back or retry.
	const ready = !error && loaded?.month === month && loaded.page === page ? loaded.result : null;
	const loading = !error && !ready;
	const shown = error ? null : (ready ?? loaded?.result);
	function move(value: string, nextPage: number) {
		if (!value || nextPage < 1 || (month === value && page === nextPage)) return;
		setError("");
		// Keep both buttons until the person changes month. Returning to a shorter first
		// page should not remove the focused button, even while the response is pending.
		setQuery({ month: value, page: nextPage, paging: value === month });
	}
	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const expenseId = new FormData(event.currentTarget).get("expense");
		const selected = ready?.expenses.find((e) => e.id === expenseId);
		if (selected) link(selected.id, selected.version);
	}
	return (
		<form onSubmit={submit} className="grid min-w-0 gap-3">
			<p className="text-ink-muted">
				Elige el gasto que corresponde a {bill.label}. Puede ser de otro mes.
			</p>
			<MonthStepper
				className="justify-self-start md:w-fit"
				label={monthLabel(month)}
				previous={month === "1000-01" ? null : () => step(-1)}
				next={month === "9999-12" ? null : () => step(1)}
				onChoose={() => setChoosing((v) => !v)}
			/>
			{choosing && (
				<Field
					type="month"
					id="expenseMonth"
					label="Mes del gasto"
					min="1000-01"
					max="9999-12"
					value={month}
					onChange={(event) => move(event.target.value, 1)}
				/>
			)}
			<div aria-busy={loading} className="grid min-w-0 gap-3">
				<p className="min-h-5 scroll-mb-36" role="status" ref={status} tabIndex={-1}>
					{loading
						? "Buscando gastos…"
						: ready && !ready.expenses.length
							? page > 1
								? "No quedan gastos en esta página."
								: "No hay gastos en ese mes."
							: ready && (query.paging || ready.more || attempt > 0)
								? "Página " + page
								: ""}
				</p>
				{loading && !shown?.expenses.length && (
					<div aria-hidden className="divide-line border-line divide-y border-y">
						{[0, 1, 2].map((i) => (
							<div key={i} className="flex min-h-[72px] items-center gap-3">
								<Skeleton className="size-6 shrink-0 rounded-full" />
								<div className="grid flex-1 gap-2">
									<Skeleton className="h-4 w-3/5" />
									<Skeleton className="h-3.5 w-4/5" />
								</div>
							</div>
						))}
					</div>
				)}
				{error && (
					<div className="grid gap-2">
						<p className="text-danger" role="alert">
							{error}
						</p>
						<Button
							variant="secondary"
							className="justify-self-start"
							onClick={() => {
								status.current?.focus();
								setError("");
								setAttempt((n) => n + 1);
							}}
						>
							Reintentar
						</Button>
					</div>
				)}
				{shown && shown.expenses.length > 0 && (
					<fieldset
						aria-label="Gastos disponibles"
						className={"divide-line min-w-0 divide-y" + (ready ? "" : " opacity-55")}
						disabled={!ready}
					>
						{shown.expenses.map((e) => (
							<label key={e.id} className="flex items-center gap-3 py-3">
								<input
									type="radio"
									value={e.id}
									name="expense"
									className="border-control checked:border-ink size-6 shrink-0 cursor-pointer appearance-none rounded-full border checked:border-[7px] forced-colors:appearance-auto"
									disabled={e.linked || e.currency !== "CLP"}
									required
								/>
								<span className="grid min-w-0 gap-1">
									<span className="font-bold">
										{e.name} · {formatMoney(e.amountMinor, e.currency)}
									</span>
									<span className="text-ink-muted text-sm">
										{formatExpenseDate(e.expenseDate)} · Pagó {names.get(e.payerId) ?? e.payer}
									</span>
									{e.linked ? (
										<span>Ya vinculado</span>
									) : e.currency !== "CLP" ? (
										<span>En otra moneda. No se puede vincular.</span>
									) : e.suggested ? (
										<span className="text-positive-strong">Coincide con la regla</span>
									) : null}
									<Link
										href={"/expenses/" + e.id}
										target="_blank"
										rel="noopener"
										className={textLink}
									>
										Ver gasto <ExternalLink aria-hidden size={14} />
									</Link>
								</span>
							</label>
						))}
					</fieldset>
				)}
				{(query.paging || ready?.more) && (
					// aria-disabled keeps a focused button focused when its page has no neighbour.
					<div className="flex flex-wrap gap-2">
						<Button
							variant="secondary"
							className={pageButton}
							aria-disabled={page === 1}
							onClick={() => move(month, page - 1)}
						>
							Anterior
						</Button>
						<Button
							variant="secondary"
							className={pageButton}
							aria-disabled={!ready?.more}
							onClick={() => {
								if (ready?.more) move(month, page + 1);
							}}
						>
							Siguiente
						</Button>
					</div>
				)}
				<div className="bg-surface sticky bottom-0 flex flex-col gap-3 pt-3 md:flex-row-reverse">
					{ready && ready.expenses.length > 0 && (
						<Button
							type="submit"
							disabled={ready.expenses.every((e) => e.linked || e.currency !== "CLP")}
						>
							Vincular gasto
						</Button>
					)}
					<Button variant="secondary" onClick={cancel}>
						Cancelar
					</Button>
				</div>
			</div>
		</form>
	);
}

export function BillDetail({
	initial,
	applied,
	opened,
	latest,
	names,
	today,
	viewerId,
	close,
	saved,
}: {
	initial?: "invoice" | "pay";
	applied?: AppliedNotice;
	/** The bill as the person opened it. Every write names this revision. */
	opened: MonthlyBill;
	/** The same bill in the newest page data, or null when the month no longer has it. */
	latest: MonthlyBill | null;
	names: ReadonlyMap<string, string>;
	today: string;
	viewerId: string;
	close: () => void;
	saved: (message: string) => void;
}) {
	const router = useRouter();
	const [pinned, setPinned] = useState(opened);
	// Reimbursements and expense links can change without a new revision. Show them, but
	// keep the opened bill, its edits and selections once someone else changes the bill.
	const bill = latest && latest.revision === pinned.revision ? latest : pinned;
	const changed = bill !== latest;
	const [generation, setGeneration] = useState(0);
	const [file, setFile] = useState<File | null>(null);
	const [mode, setMode] = useState<"detail" | "invoice" | "pay" | "match">(initial ?? "detail");
	const [amount, setAmount] = useState(bill.actualAmountMinor);
	const [raw, setRaw] = useState<string>();
	const [amountError, setAmountError] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	const footerRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (generation) {
			const title = footerRef.current?.closest("dialog")?.querySelector("h2");
			if (title) {
				title.tabIndex = -1;
				title.focus();
			}
		}
	}, [generation]);
	function reload() {
		if (!latest) return close();
		setPinned(latest);
		setFile(null);
		setMode("detail");
		setAmount(latest.actualAmountMinor);
		setRaw(undefined);
		setAmountError("");
		setError("");
		setGeneration((n) => n + 1);
	}
	function failed(message: string, status?: number) {
		setError(message);
		setBusy(false);
		// Show the other person's change instead of asking for a manual reload.
		if (status === 409) router.refresh();
	}
	/** Work begun on an older revision must not be saved under the new one. */
	function blocked() {
		if (!changed) return false;
		footerRef.current?.querySelector<HTMLButtonElement>("[data-bill-recover]")?.focus();
		return true;
	}
	const {
		month,
		ruleId,
		revision,
		expense,
		invoice,
		actualAmountMinor,
		expectedAmountMinor,
		paidOn,
	} = bill;
	const ref = { month, ruleId, revision };
	const fileUrl = path + "/invoice?" + new URLSearchParams(ref);
	async function save(url: string, init: RequestInit, message: string) {
		if (busy || blocked()) return;
		setBusy(true);
		setError("");
		const response = await apiRequest(url, init);
		if (response.err) return failed(response.val.message, response.val.httpStatus);
		saved(message);
	}
	function change(input: BillChange, message: string) {
		return save(path, { method: "PATCH", body: JSON.stringify(input) }, message);
	}
	async function prepare() {
		if (busy || blocked()) return;
		setBusy(true);
		setError("");
		const response = await apiRequest<{ draftId: string }>(path + "/draft", {
			method: "POST",
			body: JSON.stringify(ref),
		});
		if (response.ok) return router.push(expenseDraftPath(response.val.draftId) + "/edit");
		failed(response.val.message, response.val.httpStatus);
	}
	function receive(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		if (raw || amount === null || parseClpAmount(String(data.get("amount"))) !== amount) {
			setAmountError("Ingresa un monto en pesos enteros desde $0.");
			document.getElementById("actual")?.focus();
			return;
		}
		change(
			{
				...ref,
				action: "invoice",
				actualAmountMinor: amount,
				dueDate: String(data.get("dueDate")) || null,
			},
			"Boleta guardada.",
		);
	}
	function payment(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		change(
			{
				...ref,
				action: "payment",
				paidOn: String(new FormData(event.currentTarget).get("paidOn")),
			},
			"Pago al proveedor registrado.",
		);
	}
	function attach() {
		if (!file) return;
		save(
			fileUrl,
			{
				method: "PUT",
				body: file,
				headers: {
					"content-type": file.type,
					"x-receipt-filename": encodeURIComponent(file.name),
					"x-receipt-size": String(file.size),
				},
			},
			"Archivo guardado.",
		);
	}
	function switchMode(next: typeof mode) {
		setError("");
		setMode(next);
		setGeneration((n) => n + 1);
	}
	const total = actualAmountMinor ?? expectedAmountMinor;
	const title =
		mode === "match"
			? "Vincular un gasto"
			: mode === "invoice"
				? actualAmountMinor === null
					? "Agregar boleta"
					: "Corregir boleta"
				: bill.label;
	const showPayment = mode === "detail" || mode === "pay";
	return (
		<Dialog
			title={title}
			size={mode === "detail" ? "wide" : mode === "invoice" ? "default" : "lg"}
			open
			scrollableReview
			onClose={() => {
				if (!busy) close();
			}}
			actions={
				mode === "invoice" ? (
					<Button
						type="submit"
						form="receive-bill"
						loading={busy}
						loadingLabel="Guardando…"
						className="w-full"
					>
						Guardar boleta
					</Button>
				) : undefined
			}
		>
			<fieldset
				className="grid min-w-0 gap-[18px] text-[.9375rem] leading-[1.4] [overflow-wrap:anywhere]"
				disabled={busy}
				key={generation}
			>
				{mode === "invoice" && (
					<form id="receive-bill" onSubmit={receive} className="grid min-w-0 gap-4">
						<p className="text-ink-muted">
							{actualAmountMinor === null
								? "Llegó la boleta de " +
									bill.label +
									". Escribe el monto final" +
									(expectedAmountMinor !== null ? " y reemplaza la estimación." : ".")
								: "Corrige el monto o el vencimiento de " + bill.label + "."}
						</p>
						<MoneyInput
							id="actual"
							name="amount"
							variant="large"
							label="Monto de la boleta en CLP"
							value={amount}
							unreadable={raw}
							error={amountError}
							onValueChange={(v, text) => {
								setAmount(v);
								setRaw(text);
								setAmountError("");
							}}
							required
						/>
						<Field
							type="date"
							id="dueDate"
							name="dueDate"
							label="Fecha de vencimiento"
							defaultValue={bill.dueDate ?? ""}
							min="1000-01-01"
							max="9999-12-31"
						/>
					</form>
				)}
				{mode === "match" && (
					<Candidates
						bill={bill}
						names={names}
						cancel={() => switchMode("detail")}
						link={(expenseId, version) =>
							change({ ...ref, action: "link", expenseId, version }, "Gasto vinculado.")
						}
					/>
				)}
				{showPayment && (
					<div>
						<p className="text-ink-muted first-letter:uppercase">
							{monthLabel(month)}
							{bill.providerName && (
								<>
									{" "}
									· <span>{bill.providerName}</span>
								</>
							)}
							{bill.customerReference && <> · N.º de cliente {bill.customerReference}</>}
						</p>
						{total !== null && (
							<HeroAmount className="mt-3.5 mb-1 text-[2.625rem] md:text-[2.625rem]">
								{formatMoney(total)}
							</HeroAmount>
						)}
						<p className="text-pending font-semibold">
							{actualAmountMinor === null
								? expectedAmountMinor === null
									? "Boleta por recibir"
									: "Estimado"
								: "Boleta recibida"}
							{bill.dueDate
								? (bill.dueDate < today ? ", venció el " : ", vence el ") +
									shortDate(bill.dueDate, today)
								: ", sin vencimiento"}
							.{" "}
							{bill.responsibleId &&
								(bill.responsibleId === viewerId
									? "Te toca a ti."
									: "Le toca a " +
										(names.get(bill.responsibleId) ?? "un integrante que salió") +
										".")}
						</p>
					</div>
				)}
				{mode === "detail" && (
					<section className="border-line border-t pt-[18px]">
						<h3 className="font-display text-2xl">Boleta</h3>
						{expectedAmountMinor !== null && actualAmountMinor !== null && (
							<p className="text-ink-muted text-sm">
								Estimado · {formatMoney(expectedAmountMinor)}
							</p>
						)}
						{!changed && applied && (
							<p className="text-ink-muted">
								Último aviso usado · {formatMoney(applied.amountMinor)} de{" "}
								<bdi>{applied.clientName}</bdi> (conexión de{" "}
								<bdi>{names.get(applied.submitterId) ?? applied.submitter}</bdi>). Lo revisó{" "}
								<bdi>{names.get(applied.reviewerId) ?? applied.reviewer}</bdi> el{" "}
								{formatExpenseDate(santiagoDate(new Date(applied.reviewedAt)))}.
							</p>
						)}

						<div className="mt-2.5 flex flex-wrap items-start gap-x-3 gap-y-1">
							<Button size="sm" variant="secondary" onClick={() => switchMode("invoice")}>
								<Pencil size={17} aria-hidden />
								{actualAmountMinor === null ? "Agregar boleta" : "Corregir boleta"}
							</Button>
							{invoice && (
								<a href={fileUrl} target="_blank" rel="noopener" className={textLink}>
									<Paperclip className="shrink-0" size={16} aria-hidden />
									<span>{invoice.filename}</span>
								</a>
							)}
							{bill.paymentUrl && (
								<a
									className={textLink}
									href={bill.paymentUrl}
									rel="noopener noreferrer"
									target="_blank"
								>
									<ExternalLink size={16} aria-hidden />
									Ir al sitio de pago
								</a>
							)}
							{actualAmountMinor !== null && (
								<details>
									<summary className={disclosure}>
										{invoice ? "Cambiar o quitar archivo" : "Adjuntar archivo"}
									</summary>
									<div className="grid min-w-0 gap-3 pb-4">
										<AttachmentInput
											accept={RECEIPT_CONTENT_TYPES}
											disabled={busy}
											file={file}
											hint="JPG, PNG, WebP o PDF de hasta 10 MB."
											label="Archivo de la boleta"
											onChange={setFile}
											onClear={() => setFile(null)}
										/>
										<Button onClick={attach} disabled={!file}>
											{invoice ? "Reemplazar archivo" : "Guardar archivo"}
										</Button>
										{invoice && (
											<Button
												variant="secondary"
												onClick={() => save(fileUrl, { method: "DELETE" }, "Archivo eliminado.")}
											>
												Quitar archivo
											</Button>
										)}
									</div>
								</details>
							)}
						</div>
					</section>
				)}
				{showPayment && (
					<section className="border-line border-t pt-[18px]">
						<div className="flex flex-wrap items-start justify-between gap-2">
							<h3 className="font-display text-2xl">Pago al proveedor</h3>
							<span
								className={paidOn ? "text-positive font-semibold" : "text-pending font-semibold"}
							>
								{paidOn ? "Pagado el " + shortDate(paidOn, today) : "Por pagar"}
							</span>
						</div>
						<p className="text-ink-muted mb-2.5 text-sm">
							Anota cuándo la pagaron. {BRAND.name} no mueve plata ni salda reembolsos con esto.
						</p>
						<form className="grid min-w-0 gap-3 min-[380px]:grid-cols-2" onSubmit={payment}>
							<Field
								type="date"
								label="Fecha de pago"
								id="paidOn"
								name="paidOn"
								defaultValue={paidOn ?? today}
								min="1000-01-01"
								max={today}
								required
							/>
							<Button type="submit">{paidOn ? "Corregir pago" : "Marcar como pagada"}</Button>
							{paidOn && (
								<Button
									variant="secondary"
									onClick={() =>
										change(
											{ ...ref, action: "payment", paidOn: null },
											"Pago marcado como pendiente.",
										)
									}
								>
									Dejar pago pendiente
								</Button>
							)}
						</form>
					</section>
				)}
				{mode === "detail" && (
					<section className="border-line border-t pt-[18px]">
						<h3 className="font-display text-2xl">Gasto de la casa</h3>
						<p className="text-ink-muted text-sm">
							{expense
								? "Gasto vinculado"
								: bill.deletedExpenseId
									? "El gasto vinculado se eliminó"
									: bill.draft
										? "Gasto en preparación"
										: bill.charge
											? "Por acordar en una salida"
											: "Sin gasto vinculado"}
						</p>
						{expense ? (
							<div>
								<Link className={textLink} href={"/expenses/" + expense.id}>
									{expense.name} · {formatMoney(expense.amountMinor, expense.currency)}
								</Link>
								<p>
									{formatExpenseDate(expense.expenseDate)} · Pagó{" "}
									{names.get(expense.payerId) ?? expense.payer}
								</p>
								{expense.changed && (
									<p className="text-pending-strong">
										El gasto cambió desde que lo vinculaste. Revisa si todavía corresponde.
									</p>
								)}
								{actualAmountMinor !== null && expense.amountMinor !== actualAmountMinor && (
									<p className="text-pending-strong">El monto difiere de la boleta.</p>
								)}
								<p className="mt-2">
									Reembolsado con transferencias ·{" "}
									{formatMoney(expense.reimbursedMinor - expense.settledMinor, expense.currency)}
								</p>
								{expense.settledMinor > 0 && (
									<p>
										Descontado por acuerdos · {formatMoney(expense.settledMinor, expense.currency)}
									</p>
								)}
								<p>Por reembolsar · {formatMoney(expense.remainingMinor, expense.currency)}</p>
								{expense.changed && (
									<Button
										variant="secondary"
										className="mt-2"
										onClick={() =>
											change(
												{ ...ref, action: "link", expenseId: expense.id, version: expense.version },
												"Vínculo confirmado.",
											)
										}
									>
										Confirmar vínculo
									</Button>
								)}
							</div>
						) : bill.deletedExpenseId ? (
							<p className="text-ink-muted">
								Puedes restaurarlo desde los gastos eliminados, o desvincularlo para usar otro.
							</p>
						) : bill.draft ? (
							<BillDraftDetail
								bill={bill}
								names={names}
								release={() => change({ ...ref, action: "unlink" }, "Borrador separado.")}
								viewerId={viewerId}
							/>
						) : bill.charge ? (
							<BillChargeDetail bill={bill} names={names} />
						) : (
							<BillProposalDetail
								bill={bill}
								names={names}
								prepare={prepare}
								search={() => switchMode("match")}
							/>
						)}
						{bill.draft || bill.charge ? null : expense || bill.deletedExpenseId ? (
							<details>
								<summary tabIndex={0} className={disclosure}>
									Desvincular gasto
								</summary>
								<p className="mb-3">
									Solo se quitará el vínculo. El gasto, sus reembolsos y el pago al proveedor se
									mantienen.
								</p>
								<Button
									variant="secondary"
									onClick={() => change({ ...ref, action: "unlink" }, "Gasto desvinculado.")}
								>
									Confirmar desvinculación
								</Button>
							</details>
						) : null}
					</section>
				)}
			</fieldset>
			<div
				ref={footerRef}
				className={
					"bg-surface sticky bottom-0 grid gap-2 text-sm" +
					(busy || error || changed ? " py-3" : "")
				}
			>
				<p role="status" className={changed && !busy ? "text-pending-strong" : undefined}>
					{busy
						? "Guardando…"
						: !changed
							? ""
							: latest
								? "Alguien cambió esta cuenta. Lo que no guardaste no se aplicará a la versión nueva."
								: "Esta cuenta ya no está en este mes."}
				</p>
				{!busy && error && (
					<p role="alert" className="text-danger">
						{error}
					</p>
				)}
				{changed && (
					<Button
						variant="secondary"
						className="justify-self-start"
						disabled={busy}
						onClick={reload}
						data-bill-recover
					>
						{latest ? "Ver la versión actual" : "Cerrar"}
					</Button>
				)}
			</div>
		</Dialog>
	);
}
