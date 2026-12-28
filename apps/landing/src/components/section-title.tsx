import type { ComponentProps } from "react";
import { cn } from "@cuentala/ui/cn";

export function SectionTitle({ className, ...props }: ComponentProps<"h2">) {
	return (
		<h2
			className={cn("font-display text-[clamp(2.25rem,4.6vw,3.625rem)] leading-[1.04]", className)}
			{...props}
		/>
	);
}
