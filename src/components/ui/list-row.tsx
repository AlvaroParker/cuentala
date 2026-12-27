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
		"flex min-h-11 w-full min-w-0 items-center gap-3 rounded-[14px] px-1 py-[13px] text-left leading-[1.3] [overflow-wrap:anywhere] md:px-3",
		(href || onClick) && "hover:bg-blush active:bg-blush-strong",
		selected && "bg-blush",
		className,
	);
	const content = (
		<>
			{leading}
			<span className="min-w-0 flex-1">
				<strong className="block">{title}</strong>
				{description != null && (
					<span className="text-ink-muted mt-0.5 block text-sm">{description}</span>
				)}
			</span>
			{(amount != null || status != null) && (
				<span className="max-w-[45%] min-w-0 text-right tabular-nums">
					{amount != null && <strong className="block">{amount}</strong>}
					{status != null && <span className="mt-0.5 block text-sm font-semibold">{status}</span>}
				</span>
			)}
			{chevron && <ChevronRight aria-hidden size={20} />}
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
