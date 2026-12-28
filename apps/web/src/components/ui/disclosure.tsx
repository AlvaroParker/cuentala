import { ChevronDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@cuentala/ui/cn";

export function Disclosure({
	summary,
	children,
	className,
	...props
}: ComponentProps<"details"> & { summary: ReactNode }) {
	return (
		<details {...props} className={cn("group/disclosure border-line min-w-0 border-t", className)}>
			<summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 font-bold [overflow-wrap:anywhere] hover:underline [&::-webkit-details-marker]:hidden">
				{summary}
				<ChevronDown
					aria-hidden
					size={20}
					className="transition-transform group-open/disclosure:rotate-180"
				/>
			</summary>
			{children}
		</details>
	);
}
