"use client";

import { Check, ChevronDown, House } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
	type KeyboardEvent,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
	useTransition,
} from "react";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { Avatar } from "@/components/ui/avatar";
import { selectHousehold } from "@/lib/api/households";
import type { HouseholdMembership } from "@/lib/types/household";
import type { SessionUser } from "@/lib/types/user";

interface HouseSwitcherProps {
	membership: HouseholdMembership;
	memberships: HouseholdMembership[];
	user: SessionUser;
}

const itemClass =
	"flex min-h-13 w-full items-center gap-3 rounded-[13px] px-3 py-[9px] text-left font-bold leading-[1.4] [overflow-wrap:anywhere] hover:bg-paper-strong focus-visible:bg-paper-strong active:bg-blush";
const divider = "mx-3 my-[7px] border-line";
const detail = "block text-sm font-medium text-ink-muted";

export function HouseSwitcher({ membership, memberships, user }: HouseSwitcherProps) {
	const router = useRouter();
	const id = useId();
	const button = useRef<HTMLButtonElement>(null);
	const menu = useRef<HTMLDivElement>(null);
	const [open, setOpen] = useState<"first" | "last" | null>(null);
	const [pending, startTransition] = useTransition();
	const [error, setError] = useState("");

	function close() {
		setOpen(null);
		button.current?.focus({ preventScroll: true });
	}

	function items() {
		return Array.from(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
	}

	useLayoutEffect(() => {
		if (open)
			items()
				.at(open === "first" ? 0 : -1)
				?.focus();
	}, [open]);

	useEffect(() => {
		if (!open) return;
		function outside(event: PointerEvent | FocusEvent) {
			if (
				event.target instanceof Node &&
				!button.current?.contains(event.target) &&
				!menu.current?.contains(event.target)
			)
				setOpen(null);
		}
		document.addEventListener("pointerdown", outside);
		document.addEventListener("focusin", outside);
		return () => {
			document.removeEventListener("pointerdown", outside);
			document.removeEventListener("focusin", outside);
		};
	}, [open]);

	function navigate(event: KeyboardEvent<HTMLDivElement>) {
		if (event.key === "Escape") {
			event.preventDefault();
			close();
			return;
		}
		if (event.key === "Tab") return close();
		if (event.key === " " && event.target instanceof HTMLAnchorElement) {
			event.preventDefault();
			event.target.click();
			return;
		}
		const entries = items();
		const index = entries.findIndex((item) => item === event.target);
		const positions = new Map([
			["ArrowDown", (index + 1) % entries.length],
			["ArrowUp", index - 1],
			["Home", 0],
			["End", -1],
		]);
		const next = positions.get(event.key);
		if (next === undefined) return;
		event.preventDefault();
		entries.at(next)?.focus();
	}

	function choose(householdId: string) {
		if (pending) return;
		if (householdId === membership.householdId) return close();
		setError("");
		startTransition(async () => {
			const result = await selectHousehold(householdId);
			if (result.err) {
				setError(result.val.message);
				return;
			}
			close();
			router.push("/");
			router.refresh();
		});
	}

	return (
		<>
			<button
				ref={button}
				type="button"
				aria-haspopup="menu"
				aria-expanded={!!open}
				aria-controls={open ? id : undefined}
				aria-label={`Casa actual: ${membership.householdName}. Ver tus casas`}
				className="hover:bg-blush-strong aria-expanded:bg-blush-strong inline-flex min-h-11 max-w-[190px] min-w-0 items-center gap-[8px] rounded-full py-2 pl-[8px] font-bold md:max-w-[178px] md:shrink-0 md:px-[12px] lg:max-w-[260px]"
				onClick={() => setOpen(open ? null : "first")}
				onKeyDown={(event) => {
					if (event.key === "Escape") close();
					if (event.key === "ArrowDown" || event.key === "ArrowUp") {
						event.preventDefault();
						setOpen(event.key === "ArrowDown" ? "first" : "last");
					}
				}}
			>
				<House aria-hidden size={19} />
				<span className="truncate">{membership.householdName}</span>
				<ChevronDown aria-hidden size={18} />
			</button>
			{open && (
				<div
					id={id}
					role="menu"
					aria-label="Tus casas y tu cuenta"
					ref={menu}
					onKeyDown={navigate}
					className="house-menu bg-surface shadow-menu absolute top-[calc(100%-1px)] right-2 max-h-[calc(100dvh-86px-var(--mobile-navigation-offset,0px))] w-[336px] max-w-[calc(100vw-16px)] overflow-y-auto overscroll-contain rounded-[20px] p-2 md:top-[calc(100%-8px)] md:right-6 lg:right-[max(32px,calc(50%-592px))]"
				>
					{memberships.map((house) => {
						const current = house.householdId === membership.householdId;
						return (
							<button
								key={house.householdId}
								className={itemClass}
								type="button"
								role="menuitemradio"
								aria-checked={current}
								aria-disabled={pending}
								tabIndex={-1}
								onClick={() => choose(house.householdId)}
							>
								<span className="min-w-0 flex-1">
									{house.householdName}
									<span className={detail}>
										{house.role === "admin" ? "Administras esta casa" : "Participas"}
									</span>
								</span>
								{current && <Check aria-hidden size={20} />}
							</button>
						);
					})}
					{error && (
						<p role="alert" className="text-danger-strong px-3 py-2 text-sm">
							{error}
						</p>
					)}
					<hr className={divider} />
					<Link
						role="menuitem"
						tabIndex={-1}
						className={itemClass}
						href="/households"
						onClick={close}
					>
						<House aria-hidden size={20} />
						Administrar tus casas
					</Link>
					<hr className={divider} />
					<Link
						role="menuitem"
						tabIndex={-1}
						className={itemClass}
						href="/settings"
						onClick={close}
					>
						<Avatar name={user.displayName} participantId={membership.participantId} size={40} />
						<span className="min-w-0 flex-1">
							{user.displayName}
							<span className={detail}>@{user.username}</span>
						</span>
					</Link>
					<SignOutButton showLabel menuItem className={`${itemClass} justify-start`} />
				</div>
			)}
		</>
	);
}
