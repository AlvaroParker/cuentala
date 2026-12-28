"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/components/ui/use-hydrated";

function printCopy() {
	const closed = document.querySelectorAll<HTMLDetailsElement>(
		"[data-statement] details:not([open])",
	);
	closed.forEach((section) => {
		section.open = true;
	});
	window.addEventListener(
		"afterprint",
		() =>
			closed.forEach((section) => {
				section.open = false;
			}),
		{ once: true },
	);
	window.print();
}

export function PrintStatement() {
	return (
		<Button
			disabled={!useHydrated()}
			size="sm"
			variant="secondary"
			className="print:hidden"
			onClick={printCopy}
		>
			<Printer aria-hidden size={18} />
			Imprimir
		</Button>
	);
}
