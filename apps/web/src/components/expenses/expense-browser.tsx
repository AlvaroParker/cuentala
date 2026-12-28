"use client";

import { useSearchParams } from "next/navigation";
import { type ReactNode, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { SplitBar } from "@/components/ui/split-bar";
import { DEFAULT_CURRENCY } from "@/lib/const/currencies";
import { expenseCountLabel } from "@/lib/util/format";
import { ExpenseList } from "./expense-list";
import {
	type ExpensePreview,
	ExpenseHeading,
	PersonShare,
	expenseBalance,
	splitLabel,
	splitParts,
} from "./expense-summary";

const desktop = "(min-width: 1024px)";
function subscribe(listener: () => void) {
	const media = window.matchMedia(desktop);
	media.addEventListener("change", listener);
	return () => media.removeEventListener("change", listener);
}

export function ExpenseBrowser({
	expenses,
	viewer,
	total,
	filtered,
	personal,
	children,
}: {
	expenses: ExpensePreview[];
	viewer: string;
	total: number;
	filtered: boolean;
	personal: boolean;
	children: ReactNode;
}) {
	const id = useSearchParams().get("gasto");
	const wide = useSyncExternalStore(
		subscribe,
		() => window.matchMedia(desktop).matches,
		() => true,
	);
	const selected = expenses.find((expense) => expense.id === id) ?? expenses[0];
	const preview = useRef<HTMLElement>(null);
	useLayoutEffect(() => {
		const panel = preview.current;
		if (!panel?.scrollTop) return;
		// Setting scrollTop does not stop a keyboard scroll that is still running, so the panel
		// would drift away from the top. The browser drops that scroll once it has drawn the panel
		// as not scrollable, which takes one full frame: hence two callbacks.
		panel.style.overflowY = "clip";
		let frame = requestAnimationFrame(() => {
			frame = requestAnimationFrame(() => {
				panel.style.overflowY = "";
				panel.scrollTop = 0;
			});
		});
		return () => {
			cancelAnimationFrame(frame);
			panel.style.overflowY = "";
		};
	}, [selected?.id]);

	// All the preview data is on this page. Native history preserves the search field,
	// the expanded filters, keyboard focus and the list's scroll position.
	function select(next: string) {
		const url = new URL(window.location.href);
		if (url.searchParams.get("gasto") === next) return;
		url.searchParams.set("gasto", next);
		window.history.pushState(null, "", url);
	}
	return (
		<div className="grid items-start gap-11 min-[1024px]:grid-cols-[minmax(0,1fr)_400px]">
			<div className="min-w-0">
				<p role="status" className="text-ink-muted mb-2.5 text-[.9375rem] md:mb-3">
					{expenseCountLabel(total)}
				</p>
				<ExpenseList
					expenses={expenses}
					personalParticipantId={viewer}
					showPersonalEmptyState={personal}
					filtered={filtered}
					selectedId={wide ? selected?.id : undefined}
					onSelect={select}
				/>
				{children}
			</div>
			{selected && (
				<aside
					aria-label="Detalle del gasto"
					ref={preview}
					tabIndex={0}
					className="sticky top-5 hidden max-h-[calc(100dvh-2.5rem)] min-w-0 scroll-py-2 overflow-y-auto rounded-[20px] min-[1024px]:block"
				>
					<Panel>
						<div aria-live="polite">
							<ExpenseHeading expense={selected} viewer={viewer} compact />
						</div>
						<p className="mb-2 text-[.9375rem] font-bold">
							{splitLabel(selected.splitMode, selected.itemized)}
						</p>
						<SplitBar
							variant="thin"
							parts={splitParts(selected.shares)}
							currency={selected.currency}
						/>
						<ul className="mt-2">
							{selected.shares.map((share) => (
								<li key={share.id} className="border-line border-b">
									<PersonShare share={share} viewer={viewer} currency={selected.currency} compact />
								</li>
							))}
						</ul>
						{expenseBalance(selected, viewer).owes && selected.currency === DEFAULT_CURRENCY && (
							<ButtonLink
								className="mt-5 w-full"
								href={
									selected.reusePayment
										? `/expenses/${selected.id}?reutilizar=1`
										: `/transfers/new?to=${encodeURIComponent(selected.payer.id)}`
								}
								arrow
							>
								{selected.reusePayment
									? "Marcar pagado"
									: `Registrar pago a ${selected.payer.name}`}
							</ButtonLink>
						)}
						<ButtonLink href={`/expenses/${selected.id}`} variant="text" arrow>
							Ver gasto completo
						</ButtonLink>
					</Panel>
				</aside>
			)}
		</div>
	);
}
