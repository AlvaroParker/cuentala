import { ArrowRight, LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/util/cn";

interface ActionProps {
	arrow?: boolean;
	size?: "sm" | "md";
	variant?: "primary" | "secondary" | "danger" | "ghost" | "text";
}

const variants = {
	primary: "bg-accent text-accent-foreground hover:bg-accent-strong",
	secondary: "bg-blush text-ink hover:bg-blush-strong",
	danger: "bg-danger text-accent-foreground hover:bg-danger-strong",
	ghost: "text-ink hover:bg-paper-strong",
	text: "text-ink hover:underline decoration-2",
};

export function buttonClassName({
	size = "md",
	variant = "primary",
	className,
}: ActionProps & { className?: string } = {}) {
	return cn(
		"group/action inline-flex min-w-0 max-w-full items-center justify-center gap-[9px] rounded-full text-center font-bold [overflow-wrap:anywhere] active:scale-[.98] disabled:active:scale-100 disabled:not-aria-busy:text-ink-muted",
		variant === "text" ? "disabled:no-underline" : "disabled:not-aria-busy:bg-paper-strong",
		variant === "text"
			? "min-h-11 gap-[7px] text-[.9375rem]"
			: size === "sm"
				? "min-h-11 px-[18px] py-2.5 text-[.9375rem]"
				: "min-h-13 px-[25px] py-[13px] text-base",
		"leading-[1.2]",
		variants[variant],
		className,
	);
}

function Arrow() {
	return (
		<ArrowRight
			aria-hidden
			className="transition-transform duration-200 group-hover/action:translate-x-[3px]"
			size={19}
		/>
	);
}

export function Button({
	arrow,
	children,
	className,
	loading,
	loadingLabel,
	disabled,
	size,
	type = "button",
	variant,
	...props
}: ComponentProps<"button"> & ActionProps & { loading?: boolean; loadingLabel?: string }) {
	const content = (
		<>
			{children}
			{arrow && <Arrow />}
		</>
	);
	return (
		<button
			className={buttonClassName({ size, variant, className })}
			type={type}
			disabled={disabled || loading}
			aria-busy={loading}
			{...props}
		>
			{loadingLabel ? (
				<span className="grid min-w-0">
					<span
						aria-hidden={loading}
						className={cn(
							"col-start-1 row-start-1 inline-flex items-center justify-center gap-[9px]",
							loading && "invisible",
						)}
					>
						{content}
					</span>
					<span
						aria-hidden={!loading}
						className={cn(
							"col-start-1 row-start-1 inline-flex items-center justify-center gap-[9px]",
							!loading && "invisible",
						)}
					>
						<LoaderCircle aria-hidden size={18} className={loading ? "animate-spin" : undefined} />
						{loadingLabel}
					</span>
				</span>
			) : (
				<>
					{loading && <LoaderCircle aria-hidden size={18} className="animate-spin" />}
					{content}
				</>
			)}
		</button>
	);
}

export function ButtonLink({
	arrow,
	children,
	className,
	size,
	variant,
	...props
}: ComponentProps<typeof Link> & ActionProps) {
	return (
		<Link className={buttonClassName({ size, variant, className })} {...props}>
			{children}
			{arrow && <Arrow />}
		</Link>
	);
}
