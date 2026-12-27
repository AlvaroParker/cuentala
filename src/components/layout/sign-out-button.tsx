"use client";

import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";
import { announceSessionChange } from "@/components/layout/household-tab-sync";
import { Button } from "@/components/ui/button";
import { IconDisc } from "@/components/ui/list-row";
import { useHydrated } from "@/components/ui/use-hydrated";
import { cn } from "@/lib/util/cn";

interface SignOutButtonProps {
	className?: string;
	showLabel?: boolean;
	menuItem?: boolean;
	row?: boolean;
}

export function SignOutButton({ className, showLabel = false, menuItem, row }: SignOutButtonProps) {
	const hydrated = useHydrated();
	return (
		<Button
			aria-label={showLabel ? undefined : "Cerrar sesión"}
			className={cn(
				showLabel ? "w-full" : "size-11 p-0",
				row &&
					"hover:bg-blush justify-start gap-3 rounded-[14px] px-1 py-3 text-base md:px-[10px] md:py-[13px]",
				className,
			)}
			disabled={!hydrated}
			role={menuItem ? "menuitem" : undefined}
			tabIndex={menuItem ? -1 : undefined}
			size={menuItem ? undefined : "sm"}
			onClick={async () => {
				await signOut({ redirectTo: "/login" });
				announceSessionChange("signed-out");
			}}
			variant="ghost"
		>
			{row ? (
				<IconDisc icon={LogOut} tone="blush" />
			) : (
				<LogOut aria-hidden size={menuItem ? 20 : 19} />
			)}
			{showLabel ? "Cerrar sesión" : null}
		</Button>
	);
}
