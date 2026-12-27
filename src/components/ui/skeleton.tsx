import { cn } from "@/lib/util/cn";

export function Skeleton({ className }: { className?: string }) {
	return <div aria-hidden className={cn("bg-paper-strong max-w-full rounded-[10px]", className)} />;
}
