"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { BankTransferDetails } from "@/lib/types/bank-account";
import { formatBankTransferDetails } from "@/lib/util/bank-accounts";

interface BankAccountCopyActionProps {
	details: BankTransferDetails | null;
	disabled?: boolean;
	showAccount?: boolean;
}

export function BankAccountCopyAction({
	details,
	disabled,
	showAccount = true,
}: BankAccountCopyActionProps) {
	const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

	async function copy() {
		if (!details) return;
		try {
			await navigator.clipboard.writeText(formatBankTransferDetails(details));
			setStatus("copied");
		} catch {
			setStatus("error");
		}
	}

	if (!details)
		return (
			<p className="text-ink-muted flex min-h-11 items-center text-[.9375rem]">
				Datos bancarios no registrados
			</p>
		);
	return (
		<div className="min-w-0">
			{showAccount && (
				<p className="text-ink-muted text-[.9375rem]">
					{details.bankName} · {details.accountType} {details.accountNumber}
				</p>
			)}
			<Button disabled={disabled} onClick={copy} variant="text">
				{status === "copied" ? <Check aria-hidden size={18} /> : <Copy aria-hidden size={18} />}
				{status === "copied" ? "Datos copiados" : "Copiar datos bancarios"}
			</Button>
			{status === "copied" ? (
				<p className="sr-only" role="status">
					Datos bancarios copiados.
				</p>
			) : status === "error" ? (
				<p className="text-danger mt-3 text-xs" role="alert">
					No pudimos copiar los datos bancarios. Inténtalo nuevamente.
				</p>
			) : null}
		</div>
	);
}
