import { ReceiptText } from "lucide-react";
import { expenseKindIcon } from "@/components/expenses/expense-kind-icon";
import { isExpenseKindIconKey } from "@/lib/const/expense-kinds";

export function paymentIcon(key: string | null | undefined) {
	return key && isExpenseKindIconKey(key) ? expenseKindIcon(key) : ReceiptText;
}
