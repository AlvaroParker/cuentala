"use client";

import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import {
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	useTransition,
} from "react";

const CHANNEL_NAME = "depto-household";
/** A channel also delivers to the listener in the tab that sends the message. */
const THIS_TAB = Math.random();

type Identity = { accountId: string; householdId: string | null };
const MountedHousehold = createContext<Identity | null>(null);

export function useHasHousehold() {
	return Boolean(useContext(MountedHousehold)?.householdId);
}

/** Client navigation retains the shell and unanswered payments. If a membership ended
 * in another session, the server may select a different house for the next page. */
export function HouseholdMain({
	accountId,
	householdId,
	children,
	className,
}: Identity & {
	children: ReactNode;
	className?: string;
}) {
	const mounted = useContext(MountedHousehold);
	const changed = mounted?.accountId !== accountId || mounted.householdId !== householdId;
	useEffect(() => {
		if (changed) window.location.reload();
	}, [changed]);
	return (
		<main className={className}>
			{changed ? <p role="status">Actualizando la casa…</p> : children}
		</main>
	);
}

function openChannel() {
	try {
		return new BroadcastChannel(CHANNEL_NAME);
	} catch {
		return null;
	}
}

/** Sign-in can lead straight to an invitation or OAuth consent, outside this layout. */
export function announceSessionChange(session: "signed-in" | "signed-out") {
	const channel = openChannel();
	channel?.postMessage({ session, tab: THIS_TAB });
	channel?.close();
}

/** Cover even an open dialog without interrupting its requests, review or selected files. */
function SessionCheck() {
	const ref = useRef<HTMLDialogElement>(null);
	useLayoutEffect(() => {
		const dialog = ref.current!;
		dialog.showModal();
		return () => dialog.close();
	}, []);

	return (
		<dialog
			aria-label="Comprobando la sesión"
			className="bg-surface text-ink backdrop:bg-paper shadow-dialog fixed inset-0 m-auto max-w-[calc(100%-32px)] rounded-[22px] p-6 font-semibold"
			onCancel={(event) => event.preventDefault()}
			ref={ref}
		>
			<p role="status" className="flex items-center gap-3 [overflow-wrap:anywhere]">
				<LoaderCircle aria-hidden className="animate-spin" size={19} /> Comprobando la sesión…
			</p>
		</dialog>
	);
}

/** Household selection and sign-in are shared by all tabs in this browser. */
export function HouseholdTabSync({
	accountId,
	householdId,
	children,
}: {
	accountId: string;
	householdId: string | null;
	children: ReactNode;
}) {
	const router = useRouter();
	const [originalAccount] = useState(accountId);
	const [checking, startCheck] = useTransition();
	const [redirect, setDestination] = useState<"/" | "/login" | null>(null);
	// A refresh can identify the new person before the other tab announces its account.
	const destination = redirect ?? (originalAccount !== accountId ? "/" : null);

	// Text enlargement can reflow the bar. CSS owns its visibility and initial offset.
	useLayoutEffect(() => {
		const bar = document.querySelector<HTMLElement>("[data-mobile-navigation]");
		if (!bar || typeof ResizeObserver === "undefined") return;
		const root = document.documentElement;
		const observer = new ResizeObserver(() => {
			if (bar.offsetHeight) root.style.setProperty("--bar-height", `${bar.offsetHeight}px`);
			else root.style.removeProperty("--bar-height");
		});
		observer.observe(bar);
		return () => {
			observer.disconnect();
			root.style.removeProperty("--bar-height");
		};
	}, [householdId, destination]);

	useEffect(() => {
		if (destination) {
			// Unmount the previous account and its files before waiting for a new page.
			window.location.replace(destination);
			return;
		}
		const restored = (event: PageTransitionEvent) => {
			if (event.persisted) router.refresh();
		};
		window.addEventListener("pageshow", restored);
		const channel = openChannel();
		if (!channel) {
			const refresh = () => router.refresh();
			window.addEventListener("focus", refresh);
			return () => {
				window.removeEventListener("focus", refresh);
				window.removeEventListener("pageshow", restored);
			};
		}
		channel.onmessage = ({ data }: MessageEvent<unknown>) => {
			if (typeof data === "string" && data !== householdId) router.refresh();
			if (typeof data !== "object" || !data) return;
			if ("session" in data) {
				// The tab that signs out already goes to a page of its choice.
				if (data.session === "signed-out" && !("tab" in data && data.tab === THIS_TAB))
					setDestination("/login");
				// Hide the previous session while the server identifies the account. A
				// renewal in the same household keeps unsaved work, including selected files.
				if (data.session === "signed-in") startCheck(() => router.refresh());
			} else if (
				"accountId" in data &&
				typeof data.accountId === "string" &&
				data.accountId !== accountId
			)
				setDestination("/");
		};
		// Existing tabs understand the household string. A different account can belong
		// to the very same household, or have no household selected yet.
		channel.postMessage({ accountId });
		if (householdId) channel.postMessage(householdId);
		return () => {
			channel.close();
			window.removeEventListener("pageshow", restored);
		};
	}, [accountId, destination, householdId, router]);

	return destination ? (
		<main className="p-6">
			<p role="status">
				La sesión cambió en otra pestaña.{" "}
				<a className="underline" href={destination}>
					Continuar
				</a>
			</p>
		</main>
	) : (
		<>
			<MountedHousehold value={{ accountId, householdId }}>{children}</MountedHousehold>
			{checking ? <SessionCheck /> : null}
		</>
	);
}
