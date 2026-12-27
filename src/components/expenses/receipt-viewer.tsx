import { buttonClassName } from "@/components/ui/button";
import { Eye } from "lucide-react";

export function ReceiptViewer({ expenseId, filename }: { expenseId: string; filename: string }) {
	return (
		<a
			className={buttonClassName({ variant: "text" })}
			aria-label={`Ver ${filename} en otra pestaña`}
			href={`/api/expenses/${expenseId}/receipt`}
			rel="noreferrer"
			target="_blank"
		>
			<Eye aria-hidden size={18} /> Ver boleta
		</a>
	);
}
