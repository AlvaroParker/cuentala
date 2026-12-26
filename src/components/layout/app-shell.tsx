import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { HouseSwitcher } from "@/components/layout/house-switcher";
import { DesktopNavigation, MobileNavigation } from "@/components/layout/navigation";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { ButtonLink } from "@/components/ui/button";
import { HOUSEHOLD_META_NAME } from "@/lib/api/household-header";
import { BRAND } from "@/lib/const/brand";
import type { HouseholdMembership } from "@/lib/types/household";
import type { SessionUser } from "@/lib/types/user";

interface AppShellProps {
	children: ReactNode;
	membership: HouseholdMembership | null;
	memberships: HouseholdMembership[];
	user: SessionUser;
}

function Header({ account = false, children }: { account?: boolean; children: ReactNode }) {
	return (
		<header
			data-app-header=""
			className="bg-blush relative z-50 flex min-h-[62px] items-center justify-between gap-2 px-5 max-[340px]:px-3 md:min-h-[82px] md:gap-2.5 md:px-6 lg:gap-5 lg:px-[max(32px,calc(50%-592px))]"
		>
			<Link
				aria-label={`${BRAND.name}, ir a ${account ? "tus casas" : "resumen"}`}
				className="flex min-h-11 min-w-11 shrink-0 items-center rounded-lg hover:opacity-80"
				href={account ? "/households" : "/"}
			>
				<Image
					alt=""
					className="h-auto w-32 max-[340px]:hidden md:w-[138px] lg:w-[168px]"
					height={104}
					width={557}
					src="/cuentala.svg"
					loading="eager"
					unoptimized
				/>
				<Image
					alt=""
					className="hidden max-[340px]:block"
					height={32}
					width={32}
					src="/favicon.svg"
					unoptimized
				/>
			</Link>
			{children}
		</header>
	);
}

export function AppShell({ children, membership, memberships, user }: AppShellProps) {
	if (!membership)
		return (
			<>
				<Header account>
					<div className="flex min-w-0 items-center gap-3">
						<ButtonLink href="/settings" variant="text">
							Tu cuenta
						</ButtonLink>
						<SignOutButton
							showLabel
							className="w-auto gap-[7px] p-0 text-[.9375rem] hover:bg-transparent hover:underline"
						/>
					</div>
				</Header>
				{children}
			</>
		);
	return (
		<>
			<meta content={membership.householdId} name={HOUSEHOLD_META_NAME} />
			<Header>
				<DesktopNavigation />
				<HouseSwitcher
					key={membership.householdId}
					membership={membership}
					memberships={memberships}
					user={user}
				/>
			</Header>
			{/* Remount on household change so drafts and open dialogs cannot carry over. */}
			<div
				key={membership.householdId}
				className="min-w-0 pb-[var(--mobile-navigation-offset,0px)]"
			>
				{children}
			</div>
			<MobileNavigation />
		</>
	);
}
