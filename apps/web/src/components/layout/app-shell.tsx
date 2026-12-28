import Image from "next/image";
import logo from "@cuentala/brand/assets/cuentala.svg";
import symbol from "@cuentala/brand/assets/favicon.svg";
import Link from "next/link";
import type { ReactNode } from "react";
import { HouseSwitcher } from "@/components/layout/house-switcher";
import { DesktopNavigation, MobileNavigation } from "@/components/layout/navigation";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { ButtonLink } from "@/components/ui/button";
import { HOUSEHOLD_META_NAME } from "@/lib/api/household-header";
import { BRAND } from "@cuentala/brand";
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
			className="bg-blush relative z-50 flex min-h-[62px] items-center justify-between gap-[8px] px-[20px] max-[340px]:px-[12px] md:min-h-[82px] md:gap-[10px] md:px-[24px] lg:gap-[20px] lg:px-[max(32px,calc(50%-592px))]"
		>
			<Link
				aria-label={`${BRAND.name}, ir a ${account ? "tus casas" : "resumen"}`}
				className="flex min-h-11 min-w-[44px] shrink-0 items-center rounded-lg hover:opacity-80"
				href={account ? "/households" : "/"}
			>
				<Image
					alt=""
					className="h-auto w-[128px] max-[340px]:hidden md:w-[138px] lg:w-[168px]"
					height={104}
					width={557}
					src={logo}
					loading="eager"
					unoptimized
				/>
				<Image
					alt=""
					className="hidden max-[340px]:block"
					height={32}
					width={32}
					src={symbol}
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
					<div className="flex min-w-0 flex-wrap items-center justify-end gap-x-[12px]">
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
				<HouseSwitcher membership={membership} memberships={memberships} user={user} />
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
