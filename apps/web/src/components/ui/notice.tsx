import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@cuentala/ui/cn";

const tones = {
	info: { icon: Info, color: "bg-paper-strong text-ink" },
	pending: { icon: TriangleAlert, color: "bg-peach text-ink" },
	danger: { icon: CircleAlert, color: "bg-blush text-danger-strong" },
	success: { icon: CircleCheck, color: "bg-mint text-ink" },
};

interface NoticeProps {
	tone?: keyof typeof tones;
	title?: ReactNode;
	children: ReactNode;
	action?: ReactNode;
	icon?: ReactNode;
	trailing?: ReactNode;
	role?: "alert" | "status" | "note";
	className?: string;
}

export function Notice({
	tone = "info",
	title,
	children,
	action,
	icon,
	trailing,
	role,
	className,
}: NoticeProps) {
	const { icon: Icon, color } = tones[tone];
	return (
		<div
			className={cn(
				"flex min-w-0 items-start gap-[11px] rounded-2xl px-[17px] py-[15px] text-[.9375rem] leading-[1.45] [overflow-wrap:anywhere]",
				color,
				className,
			)}
			role={role}
		>
			{icon ?? <Icon aria-hidden size={20} />}
			<div className="min-w-0 flex-1">
				{title && <strong className="block">{title}</strong>}
				{children}
				{action && <div className="-mb-2.5">{action}</div>}
			</div>
			{trailing}
		</div>
	);
}
