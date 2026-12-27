"use client";

import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";
import { announceSessionChange } from "@/components/layout/household-tab-sync";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/components/ui/use-hydrated";
import { cn } from "@/lib/util/cn";

interface SignOutButtonProps {
	className?: string;
	showLabel?: boolean;
	menuItem?: boolean;
}

export function SignOutButton({ className, showLabel = false, menuItem }: SignOutButtonProps) {
	const hydrated = useHydrated();
	return (
		<Button
			aria-label={showLabel ? undefined : "Cerrar sesión"}
			className={cn(showLabel ? "w-full" : "size-11 p-0", className)}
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
			<LogOut aria-hidden size={menuItem ? 20 : 19} />
			{showLabel ? "Cerrar sesión" : null}
		</Button>
	);
}
