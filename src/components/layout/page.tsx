import { ArrowLeft, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/util/cn";

interface PageLink {
	href: string;
	label: string;
}

interface PageProps {
	/** Use null when the detail itself provides the page heading. */
	title: ReactNode;
	children: ReactNode;
	actions?: ReactNode;
	/** Something beside the title, such as the person's avatar. */
	leading?: ReactNode;
	back?: PageLink | { label: string; onClick: () => void };
	description?: ReactNode;
	task?: boolean;
	width?: number;
	className?: string;
}

// Put Page directly inside main or HouseholdMain, which owns the page landmark.
export function Page({
	title,
	children,
	actions,
	leading,
	back,
	description,
	task = false,
	width = 1184,
	className,
}: PageProps) {
	const backContent = (
		<>
			<ArrowLeft aria-hidden size={18} />
			{back?.label}
		</>
	);
	const backStyle = "px-2 text-base md:px-0 md:text-[.9375rem]";
	const closeStyle = "size-11 shrink-0 p-0 md:hidden";
	return (
		<div data-task={task || undefined}>
			{back && (
				<div
					data-page-back=""
					className="bg-blush flex min-h-[62px] items-center justify-between gap-3 pr-3 pl-3.5 md:mx-auto md:w-[calc(100%-48px)] md:max-w-[1184px] md:bg-transparent md:px-0 md:pt-[18px] lg:w-[calc(100%-64px)]"
				>
					{"href" in back ? (
						<>
							<ButtonLink variant="text" className={backStyle} href={back.href}>
								{backContent}
							</ButtonLink>
							<ButtonLink
								aria-label="Cerrar y volver al resumen"
								href="/"
								variant="ghost"
								size="sm"
								className={closeStyle}
							>
								<X aria-hidden size={20} />
							</ButtonLink>
						</>
					) : (
						<>
							<Button variant="text" data-dialog-close className={backStyle} onClick={back.onClick}>
								{backContent}
							</Button>
							<Button
								aria-label="Cerrar"
								variant="ghost"
								size="sm"
								className={closeStyle}
								onClick={back.onClick}
							>
								<X aria-hidden size={20} />
							</Button>
						</>
					)}
				</div>
			)}
			<div
				className={cn(
					"mx-auto w-[calc(100%-40px)] max-w-[1184px] max-[340px]:w-[calc(100%-28px)] md:w-[calc(100%-48px)] md:pb-16 lg:w-[calc(100%-64px)]",
					task ? "pt-[18px]" : "pt-[22px] pb-8",
					back ? "md:pt-[18px]" : "md:pt-10",
				)}
			>
				<div className={cn("min-w-0", className)} style={{ maxWidth: width }}>
					{title !== null && (
						<div
							className={cn(
								"mb-[18px] flex flex-wrap items-center justify-between gap-3",
								task ? "md:mb-7" : description ? "md:mb-[26px]" : "md:mb-8",
							)}
						>
							<div className="flex min-w-0 basis-full items-center gap-4 md:flex-1 md:basis-[380px]">
								{leading}
								<div className="min-w-0">
									<h1 className="font-display min-w-0 text-[2.0625rem] leading-[1.08] md:text-[2.875rem]">
										{title}
									</h1>
									{description && (
										<p className="text-ink-muted mt-2 max-w-[62ch] text-[.9375rem] leading-normal md:text-base">
											{description}
										</p>
									)}
								</div>
							</div>
							{actions}
						</div>
					)}
					{children}
				</div>
			</div>
		</div>
	);
}

export function SectionHeading({
	children,
	action,
	id,
}: {
	children: ReactNode;
	action?: PageLink;
	id?: string;
}) {
	return (
		<div className="flex flex-wrap items-center justify-between gap-x-3">
			<h2 className="font-display text-[1.5625rem] leading-[1.08] md:text-[1.75rem]" id={id}>
				{children}
			</h2>
			{action && (
				<ButtonLink variant="text" arrow href={action.href}>
					{action.label}
				</ButtonLink>
			)}
		</div>
	);
}
