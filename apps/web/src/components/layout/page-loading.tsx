"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useHasHousehold } from "@/components/layout/household-tab-sync";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@cuentala/ui/cn";

// A loading boundary can be reused for sibling routes. Read the destination on each navigation.
export function loadingShell(pathname: string, recipients: string[], hasHousehold: boolean) {
	if (["/", "/expenses", "/household", "/settings"].includes(pathname)) return "main";
	if (pathname === "/households" && !hasHousehold) return "main";
	if (
		pathname === "/expenses/new" ||
		/^\/expenses\/(?:drafts\/)?[^/]+\/edit$/.test(pathname) ||
		(pathname === "/transfers/new" && recipients.length === 1 && recipients[0])
	)
		return "task";
	return "back";
}

export function PageLoading({
	label = "Cargando",
	rowsOnly = false,
}: {
	label?: string;
	rowsOnly?: boolean;
}) {
	const shell = loadingShell(usePathname(), useSearchParams().getAll("to"), useHasHousehold());
	return (
		<main aria-busy="true" aria-label={label} data-task={shell === "task" || undefined}>
			{shell !== "main" && (
				<div
					data-page-back=""
					aria-hidden
					className="bg-blush flex min-h-[max(62px,2.75rem)] items-center justify-between gap-3 px-[20px] md:hidden"
				>
					<Skeleton className="bg-blush-strong h-4 w-20" />
					<Skeleton className="bg-blush-strong size-5 rounded-full" />
				</div>
			)}
			<div
				className={cn(
					"mx-auto w-[calc(100%-40px)] max-w-[1184px] pb-8 max-[340px]:w-[calc(100%-28px)] md:w-[calc(100%-48px)] md:pt-10 md:pb-16 lg:w-[calc(100%-64px)]",
					shell === "task" ? "pt-[18px]" : "pt-[22px]",
				)}
			>
				<Skeleton className="mb-8 h-11 w-60" />
				<div className="grid gap-8 md:grid-cols-2 md:gap-9 lg:gap-14">
					{rowsOnly ? <LoadingRows /> : <Skeleton className="h-[280px] rounded-[20px]" />}
					<LoadingRows />
				</div>
			</div>
		</main>
	);
}

function LoadingRows() {
	return (
		<div>
			{[0, 1, 2, 3].map((index) => (
				<div key={index} className="border-line flex items-center gap-3 border-t py-[13px]">
					<Skeleton className="size-11 rounded-full" />
					<div className="grid flex-1 gap-2">
						<Skeleton className="h-[15px] w-[55%]" />
						<Skeleton className="h-3 w-[35%]" />
					</div>
					<Skeleton className="h-4 w-[74px]" />
				</div>
			))}
		</div>
	);
}
