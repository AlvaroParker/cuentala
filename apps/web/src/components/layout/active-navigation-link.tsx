"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { cn } from "@cuentala/ui/cn";

interface ActiveNavigationLinkProps extends ComponentProps<typeof Link> {
	activeClassName: string;
	navigationHrefs: readonly string[];
}

/** Pages reached from a section whose own path does not start with it. */
const parents = [
	["/settlements", "/household"],
	["/transfers", "/"],
	["/statements", "/"],
	["/households", "/settings"],
	["/departures", "/settings"],
	["/former", "/settings"],
];

export function getActiveNavigationHref(
	pathname: string,
	navigationHrefs: readonly string[],
): string | undefined {
	const match = navigationHrefs
		.filter((href) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)))
		.sort((first, second) => second.length - first.length)[0];
	if (match) return match;
	const parent = parents.find(
		([path]) => pathname === path || pathname.startsWith(`${path}/`),
	)?.[1];
	return parent && navigationHrefs.includes(parent) ? parent : undefined;
}

export function ActiveNavigationLink({
	activeClassName,
	className,
	href,
	navigationHrefs,
	...props
}: ActiveNavigationLinkProps) {
	const pathname = usePathname();
	const isActive = getActiveNavigationHref(pathname, navigationHrefs) === href;

	return (
		<Link
			aria-current={isActive ? "page" : undefined}
			className={cn(className, isActive && activeClassName)}
			href={href}
			{...props}
		/>
	);
}
