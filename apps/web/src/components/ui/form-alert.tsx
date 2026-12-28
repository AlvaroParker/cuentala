import type { ReactNode } from "react";
import { Notice } from "@/components/ui/notice";

/** A failure that belongs to the whole form instead of one field. */
export function FormAlert({ children }: { children: ReactNode }) {
	return (
		<Notice tone="danger" role="alert">
			{children}
		</Notice>
	);
}
