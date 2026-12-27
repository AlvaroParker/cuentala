import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode, ComponentProps } from "react";
import { cn } from "@/lib/util/cn";

type DiscProps = {
	size?: number;
	tone?: "paper" | "blush" | "peach" | "mint";
	className?: string;
} & ({ icon: LucideIcon; children?: never } | { children: ReactNode; icon?: never });

const backgrounds = {
	paper: "bg-paper-strong",
	blush: "bg-blush",
	peach: "bg-peach",
	mint: "bg-mint",
};

export function IconDisc({
	icon: Icon,
	children,
	size = 44,
	tone = "paper",
	className,
}: DiscProps) {
	return (
		<span
			aria-hidden
			className={cn(
				"text-ink inline-grid shrink-0 place-items-center rounded-full",
				backgrounds[tone],
				className,
			)}
			style={{ width: size, height: size }}
		>
			{Icon ? <Icon size={Math.round(size * 0.47)} /> : children}
		</span>
	);
}

export function RowList({ className, ...props }: ComponentProps<"ul">) {
	return (
		<ul className={cn("border-line divide-line min-w-0 divide-y border-y", className)} {...props} />
	);
}

type RowProps = {
	title: ReactNode;
	description?: ReactNode;
	leading?: ReactNode;
	amount?: ReactNode;
	status?: ReactNode;
	actions?: ReactNode;
	chevron?: boolean;
	selected?: boolean;
	className?: string;
} & (
	| ({ href: string; onClick?: never } & Pick<
			ComponentProps<typeof Link>,
			"onNavigate" | "prefetch"
	  >)
	| { onClick?: () => void; href?: never; onNavigate?: never; prefetch?: never }
);

export function ListRow({
	title,
	description,
	leading,
	amount,
	status,
	actions,
	chevron = false,
	selected,
	href,
	onNavigate,
	prefetch,
	onClick,
	className,
}: RowProps) {
	const classes = cn(
		// The longest word can move the amount down, but must never widen a parent grid.
		"flex min-h-11 w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-[14px] px-1 py-[13px] text-left leading-[1.3] [overflow-wrap:anywhere] [contain:inline-size] md:px-3",
		(href || onClick) && "hover:bg-blush active:bg-blush-strong",
		selected && "bg-blush",
		className,
	);
	const content = (
		<>
			{leading}
			<span className="max-w-full flex-[1_1_6rem]">
				<strong className="block [overflow-wrap:break-word]">{title}</strong>
				{description != null && (
					<span className="text-ink-muted mt-0.5 block text-sm">{description}</span>
				)}
			</span>
			{(amount != null || status != null || chevron) && (
				// Amounts move below the title before they shrink, and break only when wider than the row.
				<span className="ml-auto flex max-w-full shrink-0 items-center gap-3">
					{(amount != null || status != null) && (
						<span className="min-w-0 text-right tabular-nums">
							{amount != null && <strong className="block">{amount}</strong>}
							{status != null && (
								<span className="mt-0.5 ml-auto block max-w-[9.5rem] text-sm font-semibold md:max-w-[18rem]">
									{status}
								</span>
							)}
						</span>
					)}
					{chevron && <ChevronRight aria-hidden className="shrink-0" size={20} />}
				</span>
			)}
		</>
	);
	return (
		<li>
			{href ? (
				<Link
					href={href}
					onNavigate={onNavigate}
					prefetch={prefetch}
					aria-current={selected}
					className={classes}
				>
					{content}
				</Link>
			) : onClick ? (
				<button type="button" aria-current={selected} className={classes} onClick={onClick}>
					{content}
				</button>
			) : (
				<div className={classes}>{content}</div>
			)}
			{actions && <div className="flex flex-wrap gap-x-4 pb-2">{actions}</div>}
		</li>
	);
}
