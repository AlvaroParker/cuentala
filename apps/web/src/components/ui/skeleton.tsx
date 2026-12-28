import { cn } from "@cuentala/ui/cn";

export function Skeleton({ className }: { className?: string }) {
	return <div aria-hidden className={cn("bg-paper-strong max-w-full rounded-[10px]", className)} />;
}
