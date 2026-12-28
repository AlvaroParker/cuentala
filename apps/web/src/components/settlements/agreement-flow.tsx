import { ArrowRight, Check } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/util/cn";

export function PeoplePair({
	from,
	to,
	names,
	compact = false,
}: {
	from: string;
	to: string;
	names: ReadonlyMap<string, string>;
	compact?: boolean;
}) {
	const size = compact ? 40 : 42;
	return (
		<span className={cn("inline-flex items-center", compact ? "gap-1.5" : "gap-2.5")}>
			<Avatar participantId={from} name={names.get(from) ?? "Exintegrante"} size={size} />
			<ArrowRight aria-hidden size={18} />
			<Avatar participantId={to} name={names.get(to) ?? "Exintegrante"} size={size} />
		</span>
	);
}

export function AgreementStep({
	step,
	title,
	children,
	done = false,
	current = false,
}: {
	step: number;
	title: ReactNode;
	children: ReactNode;
	done?: boolean;
	current?: boolean;
}) {
	return (
		<li className="flex items-start gap-3.5">
			<span
				aria-hidden
				className={cn(
					"grid size-[34px] shrink-0 place-items-center rounded-full text-[.9375rem] font-bold",
					done || current ? "bg-ink text-surface" : "bg-paper-strong",
				)}
			>
				{done ? <Check size={18} /> : step}
			</span>
			<div className="min-w-0">
				<strong className="block">{title}</strong>
				<p className="text-ink-muted text-[.9375rem]">{children}</p>
			</div>
		</li>
	);
}
