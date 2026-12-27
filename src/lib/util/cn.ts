import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Tailwind 4 keeps an explicit leading-* whatever text size comes with it, so merging must too.
const twMerge = extendTailwindMerge({
	override: { conflictingClassGroups: { "font-size": [] } },
});

export function cn(...inputs: ClassValue[]): string {
	return twMerge(clsx(inputs));
}
