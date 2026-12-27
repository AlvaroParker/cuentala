"use client";

import { StickyActions } from "@/components/layout/sticky-actions";
import { SectionHeading } from "@/components/layout/page";
import { MoneyInput } from "@/components/ui/money-input";
import { Avatar } from "@/components/ui/avatar";
import { Panel } from "@/components/ui/panel";
import { IconDisc, RowList, ListRow } from "@/components/ui/list-row";
import { paymentIcon } from "@/components/transfers/payment-icon";
import { BRAND } from "@/lib/const/brand";
import { allocateTransfer } from "@/lib/util/allocate-transfer";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
	type FormEvent,
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
	useTransition,
} from "react";
import { BankAccountCopyAction } from "@/components/payments/bank-account-copy-action";
import { type ExpenseChoice, ExpensePicker } from "@/components/transfers/expense-picker";
import {
	Notice,
	UnappliedMoneyNotice,
	UnsupportedCurrencyNotice,
} from "@/components/transfers/notice";
import { usePurchaseLabels } from "@/components/transfers/purchase-labels";
import {
	type TransferAttempt,
	type TransferDraft,
	useTransferDrafts,
} from "@/components/transfers/transfer-draft";
import { TransferReviewPanel } from "@/components/transfers/transfer-review-panel";
import { AttachmentInput } from "@/components/ui/attachment-input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirmationGesture } from "@/components/ui/use-confirmation-gesture";
import { Field } from "@/components/ui/field";
import { previewTransfer, recordTransfer } from "@/lib/api/transfers";
import { UNSUPPORTED_PAYMENT_CURRENCY } from "@/lib/const/currencies";
import { PAYMENT_PROOF_CONTENT_TYPES } from "@/lib/const/payment-proofs";
import {
	INSUFFICIENT_BALANCE_CODE,
	MAX_SELECTED_EXPENSES,
	SELECTION_UNAVAILABLE_CODE,
	TRANSFER_CONFLICT_CODE,
} from "@/lib/const/transfers";
import type { BankTransferDetails } from "@/lib/types/bank-account";
import type {
	TransferError,
	TransferLine,
	TransferReview,
	UnappliedMoney,
} from "@/lib/types/transfer";
import type { PayableExpense } from "@/lib/util/allocate-transfer";
import { paymentProofFileError } from "@/lib/util/attachment-file";
import { addDays, santiagoDate } from "@/lib/util/calendar";
import { parseClpAmount } from "@/lib/util/clp-input";
import { expenseCountLabel, formatExpenseDate, formatMoney } from "@/lib/util/format";

type Reviewed = TransferReview & { expenseIds?: string[] };

interface TransferFormProps {
	bankTransferDetails: BankTransferDetails | null;
	/** What is owed to the recipient, oldest first. */
	expenses: PayableExpense[];
	recipient: { id: string; name: string };
	/** The current day in Chile when the page was rendered. */
	today: string;
	unapplied: UnappliedMoney | null;
	/** A debt in another currency allows nothing new, only finding out what an attempt recorded. */
	unsupportedCurrency?: boolean;
}

interface FieldErrors {
	amount?: string;
	expenses?: string;
	paidOn?: string;
	proof?: string;
}

const FIELD_IDS: [keyof FieldErrors, string][] = [
	["amount", "transfer-amount"],
	["paidOn", "transfer-date"],
	["expenses", "transfer-expenses"],
	["proof", "transfer-proof-section"],
];

/** The amount or the selection is no longer possible. */
const isUnpayable = ({ code }: TransferError) =>
	code === INSUFFICIENT_BALANCE_CODE || code === SELECTION_UNAVAILABLE_CODE;

const isUnsupported = ({ code }: TransferError) => code === UNSUPPORTED_PAYMENT_CURRENCY.code;

const EMPTY_DRAFT: TransferDraft = {
	amount: "",
	choice: { mode: "oldest", order: [] },
	file: null,
	idempotencyKey: null,
	paidOn: "",
	unanswered: null,
};

const total = (expenses: PayableExpense[]) =>
	expenses.reduce((sum, { remainingMinor }) => sum + remainingMinor, 0);

/** A reply can arrive here after the last expense for that recipient has been settled. */
export function UnansweredTransfers() {
	const router = useRouter();
	const drafts = useTransferDrafts();
	const { attempts, registrations } = useSyncExternalStore(
		drafts.subscribe,
		drafts.notices,
		drafts.notices,
	);
	useEffect(() => {
		if (registrations.length) router.refresh();
	}, [registrations.length, router]);
	if (!attempts.length && !registrations.length) return null;
	return (
		<>
			{registrations.length ? (
				<div className="mb-5 grid gap-2" role="status">
					{registrations.map(({ transferId, recipientName, message }) => (
						<div
							key={transferId ?? recipientName}
							className="text-sm leading-5 [overflow-wrap:anywhere]"
						>
							<p>{message}</p>
							{transferId ? (
								<Link
									className="text-accent-strong inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
									href={`/transfers/${encodeURIComponent(transferId)}`}
								>
									Ver transferencia registrada a {recipientName}
								</Link>
							) : null}
						</div>
					))}
				</div>
			) : null}
			{attempts.length ? (
				<Notice className="mb-5">
					<p>
						Hay registros sin confirmar. Revisa cada transferencia antes de volver a ingresarla.
					</p>
					<ul>
						{attempts.map(({ input, review }) => (
							<li key={input.paidToParticipantId}>
								<Link
									className="text-warning-strong inline-flex min-h-11 items-center font-semibold tabular-nums underline underline-offset-4"
									href={`/transfers/new?to=${encodeURIComponent(input.paidToParticipantId)}`}
								>
									Revisar {formatMoney(input.amountMinor)} a {review.paidToParticipant.name} del{" "}
									{formatExpenseDate(input.paidOn)}
								</Link>
							</li>
						))}
					</ul>
				</Notice>
			) : null}
		</>
	);
}

/** Records a transfer that already happened: first what it was, then a review of what it pays. */
export function TransferForm({
	bankTransferDetails,
	expenses,
	recipient,
	today,
	unapplied,
	unsupportedCurrency = false,
}: TransferFormProps) {
	const router = useRouter();
	const gesture = useConfirmationGesture();
	const drafts = useTransferDrafts();
	const [draft] = useState(() => drafts.read(recipient.id));
	/** A draft or unanswered attempt the person can still recover. */
	const [recovered, setRecovered] = useState(draft);
	const initial = draft ?? EMPTY_DRAFT;
	/** Null until the person touches the form. Meanwhile, the amount follows the current debt. */
	const [typedAmount, setAmount] = useState<string | null>(draft?.amount ?? null);
	const amount = typedAmount ?? (expenses.length ? String(total(expenses)) : "");
	const [paidOn, setPaidOn] = useState(initial.paidOn);
	const [choice, setChoice] = useState<ExpenseChoice>(initial.choice);
	const [edited, setEdited] = useState(!!draft);
	const [file, setFile] = useState<File | null>(initial.file);
	const [readingProof, setReadingProof] = useState(false);
	/** The fields whose problem is on screen. The problem itself is always the current one. */
	const [checked, setChecked] = useState<(keyof FieldErrors)[]>([]);
	/** Why the server refused the amount, selection or attached file. */
	const [refusal, setRefusal] = useState<{ field: keyof FieldErrors; message: string } | null>(
		null,
	);
	const [error, setError] = useState("");
	/** Which request the server refused because of a debt in another currency. */
	const [unsupported, setUnsupported] = useState<"preview" | "record" | null>(null);
	const blocked = unsupportedCurrency || unsupported !== null;
	const [review, setReview] = useState<Reviewed | null>(null);
	const { labelOf, purchases } = usePurchaseLabels(
		expenses,
		review?.lines,
		initial.unanswered?.purchases,
	);
	/** The review that was rejected because the debt changed, and why. */
	const [rejected, setRejected] = useState<{ lines: TransferLine[]; message: string } | null>(null);
	const [wasUnsupported, setWasUnsupported] = useState(unsupportedCurrency);
	if (unsupportedCurrency !== wasUnsupported) {
		setWasUnsupported(unsupportedCurrency);
		// A review from before the other currency appeared can no longer be confirmed.
		if (unsupportedCurrency) {
			setReview(null);
			setRejected(null);
		}
	}
	// The previous instance may still be waiting for the original reply after Back.
	const registration = useSyncExternalStore(
		drafts.subscribe,
		() => drafts.read(recipient.id)?.registration,
		() => undefined,
	);
	const [progress, setProgress] = useState<number | null>(null);
	const [requesting, startTransition] = useTransition();
	const [refreshing, startRefresh] = useTransition();
	const pending = requesting || refreshing;
	const busy = useRef(false);
	const mounted = useRef(true);
	// One key for the whole form, even after going back to correct something. If the first attempt was
	// recorded but its answer got lost, the next one finds it instead of recording another.
	const idempotencyKey = useRef(initial.idempotencyKey);
	const unanswered = useRef(initial.unanswered);
	const heading = useRef<HTMLHeadingElement>(null);
	const moveFocus = useRef<"heading" | "problem" | null>(null);

	const amountMinor = parseClpAmount(amount) || null;
	const owed = new Map(expenses.map((expense) => [expense.expenseId, expense]));
	const chosen = choice.order.flatMap((id) => owed.get(id) ?? []);
	const selectedIds =
		choice.mode === "chosen" ? chosen.map(({ expenseId }) => expenseId) : undefined;
	const totalOwed = total(expenses);
	const payable = choice.mode === "chosen" ? total(chosen) : totalOwed;
	const exceedsDebt = amountMinor !== null && amountMinor > totalOwed;
	// Always something to offer, so choosing the first expense does not add a button above the list.
	const suggestedAmount = payable || totalOwed;

	function validate(): FieldErrors {
		const next: FieldErrors = {};
		if (!amount.trim()) next.amount = "Ingresa el monto que transferiste.";
		else if (amountMinor === null)
			next.amount =
				"Escribe un monto mayor que cero, en pesos y sin decimales. Por ejemplo, 25.000.";
		// No selection can cover it, so this comes before asking for more expenses. The amount is what
		// the bank says: never suggest writing a smaller one just to get through.
		else if (exceedsDebt)
			next.amount = `Le debes ${formatMoney(totalOwed)} y este monto lo supera en ${formatMoney(amountMinor - totalOwed)}. Revisa en tu banco cuánto transferiste. Si es correcto, puede faltar un gasto por registrar.`;
		if (!paidOn) next.paidOn = "Indica cuándo transferiste.";
		else if (paidOn > santiagoDate()) next.paidOn = "La fecha no puede ser futura.";
		if (choice.mode === "chosen") {
			if (!chosen.length) next.expenses = "Elige al menos un gasto.";
			else if (amountMinor !== null && !exceedsDebt && amountMinor > payable)
				next.expenses = `Los gastos elegidos suman ${formatMoney(payable)} y faltan ${formatMoney(amountMinor - payable)} por asignar. ${
					chosen.length < MAX_SELECTED_EXPENSES
						? "Elige otro gasto o revisa el monto."
						: "Ya elegiste el máximo: usa «Los más antiguos primero» o revisa el monto."
				}`;
		}
		const fileError = file && paymentProofFileError(file);
		if (fileError) next.proof = fileError;
		return next;
	}

	// The amount and the selection depend on each other, so a message is worked out again on every
	// change instead of being stored.
	const problems = validate();
	const errors: FieldErrors = {};
	for (const field of checked) errors[field] = problems[field];
	if (refusal && (refusal.field === "proof" || (!problems.amount && !problems.expenses)))
		errors[refusal.field] = refusal.message;

	useEffect(() => {
		mounted.current = true;
		// Going back can show an older copy of the page than the debt these entries are for.
		if (draft) router.refresh();
		return () => {
			mounted.current = false;
		};
	}, [draft, router]);

	useEffect(() => {
		if (registration || !edited) return;
		drafts.keep(recipient.id, {
			amount,
			choice,
			file,
			idempotencyKey: idempotencyKey.current,
			paidOn,
			unanswered: unanswered.current,
		});
	}, [amount, choice, drafts, edited, file, paidOn, recipient.id, registration]);

	// After every render: a disabled field cannot take the focus until the request is over.
	useEffect(() => {
		const target = moveFocus.current;
		if (!target || (target === "problem" && pending)) return;
		moveFocus.current = null;
		if (target === "heading") {
			heading.current?.focus({ preventScroll: true });
			heading.current?.scrollIntoView({ block: "start" });
			return;
		}
		const invalid = FIELD_IDS.find(([field]) => errors[field]);
		if (!invalid) return;
		document.getElementById(invalid[1])?.focus();
		// The list can be taller than the screen, and its message comes last.
		if (invalid[0] === "expenses")
			document.getElementById(`${invalid[1]}-error`)?.scrollIntoView({ block: "nearest" });
	});

	/** Hides the message of the field being changed, unless it is about how two of them combine. */
	function edit(change: () => void, field: keyof FieldErrors) {
		// A pasted proof can arrive after the person has typed another amount.
		setAmount((current) => current ?? amount);
		change();
		setEdited(true);
		setError("");
		if (
			refusal?.field === field ||
			(refusal?.field !== "proof" && (field === "amount" || field === "expenses"))
		)
			setRefusal(null);
		if (field !== "expenses") setChecked((current) => current.filter((shown) => shown !== field));
	}

	function choose(next: ExpenseChoice) {
		edit(() => setChoice(next), "expenses");
		if (next.mode !== choice.mode)
			setChecked((current) => current.filter((shown) => shown !== "expenses"));
	}

	/** Runs one request at a time, even if two taps arrive before the button is disabled. */
	function run(action: () => Promise<void>) {
		if (busy.current) return;
		busy.current = true;
		setError("");
		startTransition(async () => {
			try {
				await action();
			} finally {
				busy.current = false;
			}
		});
	}

	/** Loads the current debt before pointing at a field, so its message names amounts that exist. */
	function backToFields(failure: TransferError) {
		const field =
			failure.code === SELECTION_UNAVAILABLE_CODE || choice.mode === "chosen"
				? "expenses"
				: "amount";
		moveFocus.current = "problem";
		setReview(null);
		setRejected(null);
		setUnsupported(null);
		setChecked(["amount", "expenses"]);
		setRefusal({ field, message: failure.message });
		startRefresh(() => router.refresh());
	}

	function showFailure(failure: TransferError, request: "preview" | "record") {
		if (isUnsupported(failure)) {
			setUnsupported(request);
			setReview(null);
			setRejected(null);
		} else if (isUnpayable(failure)) backToFields(failure);
		else setError(failure.message);
	}

	function submitFields(event: FormEvent) {
		event.preventDefault();
		if (readingProof) return;
		const invalid = FIELD_IDS.flatMap(([field]) => (problems[field] ? field : []));
		// What is reviewed must not change with the debt.
		setAmount(amount);
		setRefusal(null);
		setChecked(invalid);
		if (amountMinor === null || invalid.length) {
			moveFocus.current = "problem";
			return;
		}
		run(async () => {
			const result = await previewTransfer({
				amountMinor,
				expenseIds: selectedIds,
				paidOn,
				paidToParticipantId: recipient.id,
			});
			if (!mounted.current) return;
			if (result.ok) {
				if (!recovered?.unanswered) setRecovered(undefined);
				setReview({ ...result.val, expenseIds: selectedIds });
			} else showFailure(result.val, "preview");
		});
	}

	/** Leaving while the request runs must not lose the key that keeps it from being repeated. */
	function keepAttempt(attempt: TransferAttempt | null, draftFile = file) {
		unanswered.current = attempt;
		const saved = {
			amount,
			choice,
			file: draftFile,
			idempotencyKey: idempotencyKey.current,
			paidOn,
			unanswered: attempt,
		};
		drafts.keep(recipient.id, saved);
		return saved;
	}

	function confirm(reviewed: Reviewed) {
		idempotencyKey.current ??= crypto.randomUUID();
		record({
			input: {
				amountMinor: reviewed.amountMinor,
				confirmationToken: reviewed.confirmationToken,
				expenseIds: reviewed.expenseIds,
				idempotencyKey: idempotencyKey.current,
				paidOn,
				paidToParticipantId: recipient.id,
			},
			file,
			purchases,
			review: reviewed,
		});
	}

	function record(attempt: TransferAttempt) {
		run(async () => {
			const previous = unanswered.current;
			const saved = keepAttempt(attempt);
			const result = await recordTransfer(attempt.input, attempt.file, setProgress);
			setProgress(null);
			// A definitive reply settles this key, even after Back. An explicit restart
			// changes the key and must never be displaced by an earlier reply.
			const current = drafts.read(recipient.id);
			if (current?.idempotencyKey !== attempt.input.idempotencyKey) return;
			// Replies may arrive in either order. A success for the original submission
			// must never erase the warning about an edited retry with the same key.
			if (current.registration && result.ok) return;
			if (
				(result.ok && !mounted.current) ||
				(result.err && result.val.code === TRANSFER_CONFLICT_CODE)
			) {
				const registration = {
					recipientName: attempt.review.paidToParticipant.name,
					message: result.ok
						? `Se registró una transferencia de ${formatMoney(attempt.input.amountMinor)}. Revisa qué datos se guardaron antes de anotar otra.`
						: result.val.message,
					transferId: result.ok ? result.val.payment.id : result.val.transferId,
				};
				unanswered.current = null;
				moveFocus.current = "heading";
				drafts.keep(recipient.id, {
					...EMPTY_DRAFT,
					idempotencyKey: current.idempotencyKey,
					registration,
				});
				return;
			}
			if (current !== saved) return;
			if (result.ok) {
				const { payment, replayed } = result.val;
				drafts.forget(recipient.id);
				router.replace(
					`/transfers/${encodeURIComponent(payment.id)}?aviso=${replayed ? "ya-registrada" : "registrada"}`,
				);
				router.refresh();
				return;
			}
			const failure = result.val;
			gesture.reset();
			// File validation runs before the server can look up an earlier attempt with this key.
			// Its refusal settles only this upload. Keep the previous request available for retry.
			if (
				failure.errors?.proof?.length &&
				(failure.httpStatus === 400 || failure.httpStatus === 413)
			) {
				const draftFile = file === attempt.file ? null : file;
				const restored = keepAttempt(previous, draftFile);
				if (!mounted.current) return;
				setRecovered(previous ? restored : undefined);
				setReview(null);
				setRejected(null);
				setFile(draftFile);
				setRefusal({
					field: "proof",
					message: `${failure.message} Elige otro comprobante o continúa sin él.`,
				});
				moveFocus.current = "problem";
				return;
			}
			// The server looks for an earlier attempt first, so these mean that nothing was recorded.
			if (
				failure.review ||
				isUnpayable(failure) ||
				isUnsupported(failure) ||
				failure.code === "TRANSFER_PROOF_NOT_SAVED"
			)
				keepAttempt(null);
			if (!mounted.current) return;
			setRecovered(unanswered.current ? saved : undefined);
			if (failure.review) {
				const { expenseIds, amountMinor, paidOn } = attempt.input;
				// The person may have edited the fields before retrying the original request.
				if (!review) {
					setAmount(String(amountMinor));
					setChoice(expenseIds ? { mode: "chosen", order: expenseIds } : EMPTY_DRAFT.choice);
					setPaidOn(paidOn);
					setFile(attempt.file);
				}
				setRejected({ lines: attempt.review.lines, message: failure.message });
				setReview({ ...failure.review, expenseIds });
				setUnsupported(null);
				// The other currency is gone, and the fields to go back to need the current expenses.
				if (unsupportedCurrency) startRefresh(() => router.refresh());
			} else showFailure(failure, "record");
		});
	}

	function editAgain() {
		moveFocus.current = "heading";
		setReview(null);
		setRejected(null);
		setError("");
	}

	function startOver() {
		idempotencyKey.current = null;
		unanswered.current = null;
		drafts.forget(recipient.id);
		setRecovered(undefined);
		setAmount(null);
		setEdited(false);
		setPaidOn("");
		setChoice(EMPTY_DRAFT.choice);
		setFile(null);
		setChecked([]);
		setRefusal(null);
		editAgain();
		router.refresh();
	}

	if (registration) {
		return (
			<section aria-labelledby="transfer-step">
				<h2
					className="font-display scroll-mt-6 text-2xl font-semibold outline-none"
					id="transfer-step"
					ref={heading}
					tabIndex={-1}
				>
					Transferencia registrada
				</h2>
				<Notice className="mt-5" role="alert">
					<p>{registration.message}</p>
					<div className="mt-1 flex flex-wrap items-center gap-x-5">
						{registration.transferId ? (
							<Link
								className="text-warning-strong inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
								href={`/transfers/${encodeURIComponent(registration.transferId)}`}
							>
								Ver la transferencia registrada
							</Link>
						) : null}
						<button
							className="text-ink-muted hover:text-ink min-h-11 font-semibold underline underline-offset-4"
							onClick={startOver}
							type="button"
						>
							Registrar otra distinta
						</button>
					</div>
				</Notice>
			</section>
		);
	}

	const retry = review ? undefined : recovered?.unanswered;
	const recovery = retry ? (
		<Notice>
			<p role="status">
				No supimos si tu último intento quedó registrado. Transferiste{" "}
				<strong className="tabular-nums">{formatMoney(retry.input.amountMinor)}</strong> a{" "}
				{retry.review.paidToParticipant.name} el {formatExpenseDate(retry.input.paidOn)}
				{retry.file ? `, con el comprobante «${retry.file.name}»` : ", sin comprobante"}.
			</p>
			<p className="mt-2">
				Si reintentas, usaremos los datos originales. Si ya se registró, verás la transferencia sin
				duplicarla.
				{blocked
					? " Si no se registró, no podrás registrarla mientras haya gastos en otra moneda."
					: null}
			</p>
			<div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
				<Button disabled={pending || readingProof} onClick={() => record(retry)}>
					Reintentar registro
				</Button>
				<Button disabled={pending || readingProof} onClick={startOver} variant="ghost">
					{expenses.length && !blocked ? "Empezar de nuevo" : "Descartar intento"}
				</Button>
			</div>
			{progress !== null ? (
				<p className="mt-2 tabular-nums" role="status">
					{progress < 100 ? `Subiendo comprobante ${progress}%` : "Guardando el registro…"}
				</p>
			) : null}
			{error ? (
				<p className="text-danger mt-2" role="alert">
					{error}
				</p>
			) : null}
		</Notice>
	) : null;

	if (blocked && !review) {
		return (
			<div className="grid gap-5">
				{recovery}
				{unsupported === "record" ? (
					<Notice role="alert">
						<p>No registramos esta transferencia.</p>
						<p className="mt-2">{UNSUPPORTED_PAYMENT_CURRENCY.message}</p>
					</Notice>
				) : (
					<UnsupportedCurrencyNotice />
				)}
			</div>
		);
	}

	if (!expenses.length && !review) {
		return (
			recovery ?? (
				<EmptyState
					action={
						<Link
							className="inline-flex min-h-11 items-center font-bold hover:underline"
							href="/transfers"
						>
							Ver pagos
						</Link>
					}
					description={refusal?.message ?? "Si ya lo registraste, lo encuentras en Pagos."}
					illustration="boleta"
					title={`No le debes nada a ${recipient.name}`}
				/>
			)
		);
	}

	const paidIds = new Set(review?.lines.map(({ expenseId }) => expenseId));
	const lines =
		amountMinor && !problems.amount
			? allocateTransfer(choice.mode === "chosen" ? chosen : expenses, amountMinor)
			: null;
	const remaining = totalOwed - (amountMinor ?? 0);
	const overpayment = exceedsDebt && errors.amount;
	const projected = lines
		? remaining
			? `Te quedan ${formatMoney(remaining)} por pagar`
			: "Quedas al día"
		: "Revisa el monto y los gastos";
	const setSuggested = (value: number) => edit(() => setAmount(String(value)), "amount");
	const invalidAmount = amount.trim() && parseClpAmount(amount) === null ? amount : undefined;

	return (
		<>
			<form
				aria-labelledby="transfer-step"
				className="flex min-h-[calc(100dvh-134px)] min-w-0 flex-col gap-5 [overflow-wrap:anywhere] md:grid md:min-h-0 md:grid-cols-2 md:items-start md:gap-9 lg:gap-14"
				noValidate
				onSubmit={submitFields}
				inert={!!review}
				aria-hidden={review ? true : undefined}
			>
				<div className="grid min-w-0 gap-5">
					<div className="flex min-w-0 items-center gap-3.5">
						<Avatar participantId={recipient.id} name={recipient.name} size={56} />
						<div className="min-w-0">
							<h2
								className="scroll-mt-6 text-lg leading-[1.3] font-bold outline-none"
								id="transfer-step"
								ref={heading}
								tabIndex={-1}
							>
								Le debes {formatMoney(totalOwed)} a {recipient.name}
								{expenses.length > 1 && " en total"}
							</h2>
							{bankTransferDetails && (
								<p className="text-ink-muted text-[.9375rem]">
									{bankTransferDetails.bankName} · {bankTransferDetails.accountType}{" "}
									{bankTransferDetails.accountNumber}
								</p>
							)}
						</div>
					</div>
					<div className="-mt-2">
						<BankAccountCopyAction
							details={bankTransferDetails}
							disabled={pending}
							showAccount={false}
						/>
					</div>
					{recovery ??
						(recovered && !review ? (
							<div className="bg-paper-strong flex min-w-0 flex-col gap-3 rounded-2xl p-4 text-sm leading-5 sm:flex-row sm:items-center sm:justify-between">
								<p role="status">Recuperamos lo que habías escrito. Todavía no está registrado.</p>
								<Button
									className="shrink-0"
									disabled={pending || readingProof}
									onClick={startOver}
									variant="secondary"
								>
									Empezar de nuevo
								</Button>
							</div>
						) : null)}
					{unapplied ? <UnappliedMoneyNotice money={unapplied} /> : null}

					<MoneyInput
						variant="large"
						required
						disabled={pending}
						id="transfer-amount"
						label="¿Cuánto transferiste?"
						value={amount.trim() ? parseClpAmount(amount) : null}
						unreadable={invalidAmount}
						error={
							overpayment ? `Son ${formatMoney(-remaining)} más de lo que le debes.` : errors.amount
						}
						aria-describedby={overpayment ? "transfer-overpayment" : undefined}
						onValueChange={(value, raw) =>
							edit(() => setAmount(raw ?? value?.toString() ?? ""), "amount")
						}
					/>
					<div className="flex flex-wrap gap-2">
						<Button
							size="sm"
							disabled={pending}
							onClick={() => setSuggested(suggestedAmount)}
							aria-pressed={amountMinor === suggestedAmount}
							variant="secondary"
						>
							Todo
						</Button>
						<Button
							size="sm"
							disabled={pending}
							onClick={() => setSuggested(Math.round(suggestedAmount / 2))}
							variant="secondary"
						>
							La mitad
						</Button>
					</div>
					<div className="grid min-w-0 gap-[6px]">
						<Field
							disabled={pending}
							error={errors.paidOn}
							id="transfer-date"
							label="¿Qué día?"
							required
							max={today}
							onChange={(event) => edit(() => setPaidOn(event.target.value), "paidOn")}
							type="date"
							value={paidOn}
						/>
						<div className="flex flex-wrap gap-x-2">
							{[
								{ days: 0, label: "Hoy" },
								{ days: -1, label: "Ayer" },
							].map(({ days, label }) => (
								<Button
									className="min-w-[44px]"
									disabled={pending}
									key={label}
									onClick={() => edit(() => setPaidOn(addDays(santiagoDate(), days)), "paidOn")}
									variant="text"
								>
									{label}
								</Button>
							))}
						</div>
					</div>
					<ExpensePicker
						amountMinor={amountMinor}
						choice={choice}
						disabled={pending}
						error={errors.expenses}
						expenses={expenses}
						labelOf={labelOf}
						onChange={choose}
					/>
					<div
						className="outline-none"
						id="transfer-proof-section"
						aria-describedby={errors.proof ? "transfer-proof-error" : undefined}
						tabIndex={-1}
					>
						<AttachmentInput
							accept={PAYMENT_PROOF_CONTENT_TYPES}
							disabled={pending}
							file={file}
							hint="JPG, PNG o WebP · máximo 10 MB. Solo tú y quien recibe la transferencia pueden verlo."
							id="transfer-proof"
							label="Comprobante (opcional)"
							chooseLabel="Adjuntar comprobante"
							onChange={(selected) => edit(() => setFile(selected), "proof")}
							onClear={() => edit(() => setFile(null), "proof")}
							onReadingChange={setReadingProof}
						/>
						{errors.proof ? (
							<p id="transfer-proof-error" className="text-danger mt-2 text-sm" role="alert">
								{errors.proof}
							</p>
						) : null}
					</div>

					{retry && (
						<p className="text-ink-muted text-sm">
							Si cambiaste los datos, revisa qué pagaría la transferencia.
						</p>
					)}
				</div>
				<Panel className="contents md:sticky md:top-5 md:grid md:gap-4">
					<div className="hidden md:block">
						<SectionHeading>Qué cubre</SectionHeading>
						{lines && (
							<RowList
								aria-label="Gastos que cubre el pago"
								className="mt-2 max-h-[40dvh] overflow-y-auto overscroll-contain"
								tabIndex={lines.length > 3 ? 0 : undefined}
							>
								{lines.map((line) => (
									<ListRow
										key={line.expenseId}
										leading={<IconDisc icon={paymentIcon(line.iconKey)} />}
										title={labelOf(line).label}
										description={
											line.remainingMinor
												? `Quedan ${formatMoney(line.remainingMinor)}`
												: "Queda al día"
										}
										amount={formatMoney(line.amountMinor)}
									/>
								))}
							</RowList>
						)}
						{!overpayment && (
							<p className="mt-3 font-semibold">
								{projected}
								{lines ? (remaining ? " a " + recipient.name : " con " + recipient.name) : ""}.
							</p>
						)}
					</div>
					<StickyActions
						className="md:gap-3.5"
						summary={
							overpayment ? (
								<p id="transfer-overpayment" className="text-danger-strong text-sm">
									{overpayment}
								</p>
							) : (
								<div className="flex flex-wrap items-center justify-between gap-x-3 md:hidden">
									{lines && <strong>Cubre {expenseCountLabel(lines.length)}</strong>}
									<span className="text-ink-muted text-[.9375rem]">{projected}</span>
								</div>
							)
						}
					>
						{error && !retry && !review && (
							<p className="text-danger text-sm" role="alert">
								{error}
							</p>
						)}
						<Button
							loading={pending && !review}
							loadingLabel="Revisando…"
							disabled={pending || readingProof}
							onClick={gesture.remember}
							type="submit"
						>
							Revisar pago{amountMinor ? ` de ${formatMoney(amountMinor)}` : ""}
						</Button>
						<p className="text-ink-muted text-center text-sm max-md:hidden">
							{BRAND.name} no mueve plata. Aquí solo queda anotado.
						</p>
					</StickyActions>
				</Panel>
			</form>
			{review && (
				<TransferReviewPanel
					error={error}
					file={file}
					labelOf={labelOf}
					onBack={editAgain}
					onConfirm={(event) => {
						if (gesture.accept(event)) confirm(review);
					}}
					paidOn={paidOn}
					pending={pending}
					progress={progress}
					rejected={rejected}
					review={review}
					unreached={
						choice.mode === "chosen"
							? chosen.filter(({ expenseId }) => !paidIds.has(expenseId))
							: []
					}
				/>
			)}
		</>
	);
}
