import { useEffect, useRef } from "react";

/** A full-page editor replaces the list, including the control that opened it. */
export function useSubview(open: boolean, close: () => void) {
	const origin = useRef<string | null>(null);
	useEffect(() => {
		if (!open) {
			if (origin.current) document.getElementById(origin.current)?.focus();
			origin.current = null;
			return;
		}
		const title = document.querySelector<HTMLElement>("main h1");
		if (title) {
			title.tabIndex = -1;
			title.focus({ preventScroll: true });
			window.scrollTo(0, 0);
		}
	}, [open]);
	useEffect(() => {
		if (!open) return;
		function escape(event: KeyboardEvent) {
			if (
				event.key === "Escape" &&
				!event.defaultPrevented &&
				!document.querySelector("dialog[open]")
			)
				close();
		}
		document.addEventListener("keydown", escape);
		return () => document.removeEventListener("keydown", escape);
	}, [open, close]);
	return (id: string) => {
		origin.current = id;
	};
}
