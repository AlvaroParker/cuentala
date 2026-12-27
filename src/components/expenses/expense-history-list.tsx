import {
	CircleCheck,
	History,
	type LucideIcon,
	Paperclip,
	Pencil,
	Plus,
	RotateCcw,
	Scale,
	Trash2,
	Undo2,
} from "lucide-react";
import { IconDisc } from "@/components/ui/list-row";
import { Disclosure } from "@/components/ui/disclosure";
import type { HistoryChange, HistoryEntry, HistoryEntryKind } from "@/lib/types/expense-history";

const timestamp = new Intl.DateTimeFormat("es-CL", {
	day: "numeric",
	month: "short",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hourCycle: "h23",
	timeZone: "America/Santiago",
});

const KIND_ICONS: Record<HistoryEntryKind, LucideIcon> = {
	corrected: Pencil,
	deleted: Trash2,
	other: History,
	payment: CircleCheck,
	proof: Paperclip,
	registered: Plus,
	restored: RotateCcw,
	reversal: Undo2,
	settlement: Scale,
	share: Pencil,
};

/** A receipt can have hundreds of lines, so longer edits start collapsed. */
const MAX_OPEN_ITEMS = 5;

function Changes({ changes }: { changes: HistoryChange[] }) {
	return (
		<dl className="grid min-w-0 gap-3">
			{changes.map(({ after, before, label, note }, index) => (
				<div
					className="grid min-w-0 gap-x-3 gap-y-0.5 text-[.9375rem] leading-5 tabular-nums min-[360px]:grid-cols-[minmax(0,40%)_minmax(0,1fr)] md:grid-cols-[150px_minmax(0,1fr)]"
					key={`${label}-${index}`}
				>
					<dt className="text-ink-muted [overflow-wrap:anywhere]">{label}</dt>
					<dd className="min-w-0 [overflow-wrap:anywhere] whitespace-pre-line">
						{before === null ? null : (
							<>
								<span className="sr-only">Antes: </span>
								<span className="text-ink-muted mr-1.5 inline-block max-w-full align-top line-through">
									{before}
								</span>
							</>
						)}
						<span className="inline-block max-w-full align-top font-bold">
							{before !== null && <span className="sr-only">Después: </span>}
							{after}
						</span>
						{note ? (
							<span className="text-pending-strong mt-1 block font-medium">{note}</span>
						) : null}
					</dd>
				</div>
			))}
		</dl>
	);
}

function ItemChanges({ items }: { items: HistoryChange[] }) {
	const heading = `Líneas del recibo: ${items.length} ${items.length === 1 ? "cambio" : "cambios"}`;
	if (items.length <= MAX_OPEN_ITEMS) {
		return (
			<div className="grid gap-3">
				<p className="text-sm font-bold">{heading}</p>
				<Changes changes={items} />
			</div>
		);
	}
	return (
		<Disclosure summary={heading}>
			<div className="pt-2">
				<Changes changes={items} />
			</div>
		</Disclosure>
	);
}

export function ExpenseHistoryList({
	entries,
	nested,
}: {
	entries: HistoryEntry[];
	nested?: boolean;
}) {
	const Heading = nested ? "h3" : "h2";
	return (
		<ol className="border-line divide-line divide-y border-y">
			{entries.map((entry) => {
				const Icon = KIND_ICONS[entry.kind];
				return (
					<li
						className="grid min-w-0 grid-cols-[40px_minmax(0,1fr)] items-start gap-3.5 py-[18px]"
						key={entry.id}
					>
						<IconDisc icon={Icon} size={40} />
						<div className="min-w-0">
							<div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
								<Heading className="font-bold">
									{entry.kind === "registered" && entry.title === "Gasto registrado"
										? "Gasto anotado"
										: entry.title}
								</Heading>
								<time className="text-ink-muted text-sm" dateTime={entry.at}>
									{timestamp.format(new Date(entry.at))}
								</time>
							</div>
							<p className="text-ink-muted text-sm">
								{entry.actorName ? `Por ${entry.actorName}` : "Sin autor registrado"}
							</p>
							{entry.changes.length || entry.items.length || entry.note ? (
								<div className="mt-2 grid min-w-0 gap-3">
									{entry.note ? (
										<p className="text-ink-muted max-w-prose text-sm leading-6">{entry.note}</p>
									) : null}
									{entry.changes.length ? <Changes changes={entry.changes} /> : null}
									{entry.items.length ? <ItemChanges items={entry.items} /> : null}
								</div>
							) : null}
						</div>
					</li>
				);
			})}
		</ol>
	);
}
