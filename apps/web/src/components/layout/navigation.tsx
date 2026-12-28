import { BookOpen, House, Plus, ReceiptText, Settings } from "lucide-react";
import Link from "next/link";
import { ActiveNavigationLink } from "@/components/layout/active-navigation-link";
import { cn } from "@cuentala/ui/cn";

const navigation = [
	{ href: "/", icon: House, label: "Resumen" },
	{ href: "/expenses", icon: ReceiptText, label: "Gastos" },
	{ href: "/household", icon: BookOpen, label: "Casa" },
	{ href: "/settings", icon: Settings, label: "Ajustes" },
] as const;

const hrefs = navigation.map(({ href }) => href);

export function DesktopNavigation() {
	return (
		<nav
			aria-label="Principal"
			className="hidden min-w-0 flex-wrap justify-center gap-[4px] font-bold md:flex"
		>
			{navigation.map(({ href, label }) => (
				<ActiveNavigationLink
					key={href}
					href={href}
					navigationHrefs={hrefs}
					activeClassName="bg-ink text-surface hover:bg-accent-strong"
					className="hover:bg-blush-strong flex min-h-11 items-center rounded-full px-[14px] py-2 active:scale-[.98] lg:px-[20px]"
				>
					{label}
				</ActiveNavigationLink>
			))}
		</nav>
	);
}

const mobileItem =
	"flex min-h-[56px] min-w-[44px] flex-[1_1_3rem] flex-col items-center justify-center gap-[4px] rounded-[14px] text-center text-[.8125rem] font-bold leading-[1.2] [overflow-wrap:anywhere] active:scale-[.98]";

export function MobileNavigation() {
	const links = navigation.map(({ href, icon: Icon, label }) => (
		<ActiveNavigationLink
			key={href}
			href={href}
			navigationHrefs={hrefs}
			activeClassName="bg-paper-strong"
			className={cn(mobileItem, "hover:bg-blush")}
		>
			<Icon aria-hidden size={21} />
			{label}
		</ActiveNavigationLink>
	));
	return (
		<nav
			aria-label="Principal"
			data-mobile-navigation=""
			className="border-line bg-surface fixed inset-x-0 bottom-0 z-40 flex flex-wrap gap-[4px] border-t px-[8px] pt-[8px] pb-[calc(12px+env(safe-area-inset-bottom))] md:hidden"
		>
			{links.slice(0, 2)}
			<Link
				className={cn(mobileItem, "bg-accent text-accent-foreground hover:bg-accent-strong")}
				href="/expenses/new"
			>
				<Plus aria-hidden size={22} /> Agregar
			</Link>
			{links.slice(2)}
		</nav>
	);
}
