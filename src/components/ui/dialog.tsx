"use client";

import { X } from "lucide-react";
import {
	type KeyboardEvent,
	type ReactNode,
	type RefObject,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/util/cn";

const focusableSelector = [
	"a[href]",
	"button:not([disabled])",
	'input:not([disabled]):not([type="hidden"])',
	"select:not([disabled])",
	"textarea:not([disabled])",
	"summary",
	'[contenteditable="true"]',
	'[tabindex]:not([tabindex="-1"])',
].join(",");

function focusFallback(preferred?: RefObject<HTMLElement | null>): void {
	const target = preferred?.current;
	const fallback =
		(target?.isConnected ? target : null) ??
		document.querySelector<HTMLElement>('[role="status"]:not(:empty)') ??
		document.querySelector<HTMLElement>("main h1, h1");
	if (!fallback) return;
	const addedTabIndex = !fallback.hasAttribute("tabindex");
	if (addedTabIndex) fallback.tabIndex = -1;
	fallback.focus();
	if (!addedTabIndex) return;
	if (document.activeElement !== fallback) {
		fallback.removeAttribute("tabindex");
		return;
	}
	fallback.addEventListener("blur", () => fallback.removeAttribute("tabindex"), { once: true });
}

interface DialogProps {
	/** Start a review at its title, before any warnings or decisions. */
	focusTitle?: boolean;
	/** Put the primary action first. On desktop it appears at the right. */
	actions?: ReactNode;
	/** A page editor stays in the normal flow so the app shell and navigation still work. */
	size?: "default" | "lg" | "wide" | "page";
	children: ReactNode;
	description?: string;
	onClose: () => void;
	open: boolean;
	/** Preferred destination when the action removes the button that opened this dialog. */
	fallbackFocus?: RefObject<HTMLElement | null>;
	/** Let keyboard users read long reviews before tabbing to the decisions at the end. */
	scrollableReview?: boolean;
	title: string;
}

export function Dialog({
	actions,
	focusTitle = false,
	size = "default",
	children,
	description,
	fallbackFocus,
	onClose,
	open,
	scrollableReview = false,
	title,
}: DialogProps) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const headingRef = useRef<HTMLDivElement>(null);
	const footerRef = useRef<HTMLDivElement>(null);
	const contentRef = useRef<HTMLDivElement>(null);
	// A review can receive End on its close button as soon as showModal focuses it.
	// Keep the scrolling region in place before the first ResizeObserver delivery.
	const [pinHeading, setPinHeading] = useState(scrollableReview || Boolean(actions));
	const returnFocusRef = useRef<HTMLElement | null>(null);
	const titleId = useId();
	const descriptionId = useId();

	function keepFocusInside(event: KeyboardEvent<HTMLDialogElement>) {
		const content = contentRef.current;
		if (
			scrollableReview &&
			pinHeading &&
			content &&
			event.target instanceof HTMLElement &&
			event.target.hasAttribute("data-dialog-close") &&
			!event.metaKey &&
			!event.ctrlKey &&
			!event.altKey &&
			!event.shiftKey
		) {
			// The close button sits outside the scrolling region when the heading is pinned.
			const page = content.clientHeight * 0.9;
			const scrollTo = {
				End: content.scrollHeight,
				Home: 0,
				PageDown: content.scrollTop + page,
				PageUp: content.scrollTop - page,
			};
			if (Object.hasOwn(scrollTo, event.key)) {
				event.preventDefault();
				content.scrollTop = scrollTo[event.key as keyof typeof scrollTo];
				return;
			}
		}
		if (event.key !== "Tab") return;
		const focusableElements = Array.from(
			event.currentTarget.querySelectorAll<HTMLElement>(focusableSelector),
		).filter(
			(element) =>
				element.getAttribute("aria-hidden") !== "true" && element.getClientRects().length > 0,
		);
		const first = focusableElements[0];
		const last = focusableElements.at(-1);
		if (!first || !last) return;

		if (event.shiftKey && document.activeElement === first) {
			event.preventDefault();
			last.focus();
		} else if (!event.shiftKey && document.activeElement === last) {
			event.preventDefault();
			first.focus();
		}
	}

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog || !open) return;

		const activeElement = document.activeElement;
		if (activeElement instanceof HTMLElement && !dialog.contains(activeElement)) {
			returnFocusRef.current = activeElement;
		}

		if (!dialog.open) {
			if (size === "page") dialog.setAttribute("open", "");
			else if (typeof dialog.showModal === "function") dialog.showModal();
			else dialog.setAttribute("open", "");
		}

		const previousBodyOverflow = document.body.style.overflow;
		if (size !== "page") document.body.style.overflow = "hidden";
		const first =
			dialog.querySelector<HTMLElement>("[data-dialog-initial-focus]") ??
			dialog.querySelector<HTMLElement>("[data-dialog-close]");
		first?.focus();

		// With large text or a long recipient, let the heading scroll away instead of
		// shrinking the form to a sliver. Recheck when the content or viewport changes.
		const heading = headingRef.current;
		const footer = footerRef.current;
		const observer =
			heading && typeof ResizeObserver !== "undefined"
				? new ResizeObserver(() => {
						// A review has a keyboard-scrollable body. On a short phone, keep both
						// decisions and Close in reach if the body can still show at least 6em of content.
						const line = Number.parseFloat(getComputedStyle(dialog).fontSize);
						const limit =
							scrollableReview && footer
								? dialog.clientHeight * 0.9 - 6 * line
								: dialog.clientHeight / 2;
						setPinHeading(heading.offsetHeight + (footer?.offsetHeight ?? 0) < limit);
					})
				: null;
		if (heading) observer?.observe(heading);
		if (footer) observer?.observe(footer);
		observer?.observe(dialog);

		// A message can appear below the visible part of a long dialog, behind pinned actions.
		const content = contentRef.current;
		const readAlerts = () =>
			Array.from(content?.querySelectorAll('[role="alert"]') ?? []).filter(
				(alert) => alert.textContent,
			);
		let shown = new Set(readAlerts().map((alert) => alert.textContent));
		const alerts = new MutationObserver(() => {
			const current = readAlerts();
			const added = current.find((alert) => !shown.has(alert.textContent));
			shown = new Set(current.map((alert) => alert.textContent));
			added?.scrollIntoView?.({ block: "nearest" });
		});
		if (content) alerts.observe(content, { characterData: true, childList: true, subtree: true });

		return () => {
			observer?.disconnect();
			alerts.disconnect();
			if (dialog.open) {
				if (typeof dialog.close === "function") dialog.close();
				else dialog.removeAttribute("open");
			}
			document.body.style.overflow = previousBodyOverflow;
			if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
			else focusFallback(fallbackFocus);
		};
	}, [fallbackFocus, open, scrollableReview, size]);

	if (size === "page") {
		return (
			<dialog
				ref={dialogRef}
				aria-labelledby={titleId}
				className="static m-0 w-full max-w-none border-0 bg-transparent p-0 text-inherit"
				onCancel={(event) => {
					event.preventDefault();
					onClose();
				}}
			>
				{open && (
					<Page
						title={<span id={titleId}>{title}</span>}
						back={{ label: "Volver", onClick: onClose }}
						width={680}
					>
						{children}
					</Page>
				)}
			</dialog>
		);
	}

	return (
		<dialog
			aria-describedby={description ? descriptionId : undefined}
			aria-labelledby={titleId}
			aria-modal="true"
			className="backdrop:bg-ink/50 fixed inset-0 z-50 m-0 h-dvh max-h-dvh w-screen max-w-none overflow-hidden border-0 bg-transparent p-0 text-inherit"
			onCancel={(event) => {
				event.preventDefault();
				onClose();
			}}
			onKeyDown={keepFocusInside}
			ref={dialogRef}
		>
			{open ? (
				<div
					className="flex h-full min-h-0 items-end justify-center pt-[env(safe-area-inset-top)] md:items-center md:p-6"
					onMouseDown={(event) => event.currentTarget === event.target && onClose()}
				>
					<div
						className={cn(
							"animate-rise shadow-dialog flex max-h-[90%] w-full min-w-0 flex-col overscroll-contain rounded-t-[22px] md:rounded-[22px]",
							size === "default" ? "bg-paper md:max-w-[460px]" : "bg-surface",
							size === "lg" && "md:max-w-[520px]",
							size === "wide" && "md:max-w-[720px]",
							pinHeading ? "overflow-clip" : "overflow-y-auto",
						)}
					>
						<div
							ref={headingRef}
							className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-4 px-5 pt-[22px] pb-4 md:px-[26px] md:pt-[26px]"
						>
							<h2
								data-dialog-initial-focus={focusTitle || undefined}
								tabIndex={focusTitle ? -1 : undefined}
								className="font-display text-ink pt-1.5 text-[min(1.625rem,11vw)] leading-[1.08] wrap-break-word md:text-[1.75rem]"
								id={titleId}
							>
								{title}
							</h2>
							<Button
								aria-label="Cerrar"
								className="bg-paper-strong hover:bg-blush size-11 shrink-0 p-0"
								size="sm"
								data-dialog-close
								onClick={onClose}
								variant="ghost"
							>
								<X aria-hidden size={20} />
							</Button>
							{description && (
								<p
									className="text-ink-muted col-span-full text-[.9375rem] [overflow-wrap:anywhere]"
									id={descriptionId}
								>
									{description}
								</p>
							)}
						</div>
						<div
							aria-labelledby={scrollableReview ? titleId : undefined}
							className={cn(
								"px-5 md:px-[26px]",
								!actions && "pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pb-[26px]",
								pinHeading ? "min-h-0 overflow-y-auto overscroll-contain" : "shrink-0",
							)}
							ref={contentRef}
							role={scrollableReview ? "region" : undefined}
							tabIndex={scrollableReview ? 0 : undefined}
						>
							{children}
						</div>
						{actions && (
							<div
								ref={footerRef}
								className="flex shrink-0 flex-col gap-2.5 px-5 pt-[22px] pb-[max(1.5rem,env(safe-area-inset-bottom))] md:flex-row-reverse md:flex-wrap md:px-[26px] md:pb-[26px]"
							>
								{actions}
							</div>
						)}
					</div>
				</div>
			) : null}
		</dialog>
	);
}
