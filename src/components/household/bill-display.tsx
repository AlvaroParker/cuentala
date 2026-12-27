import { formatMonth } from "@/lib/util/format";
import { ReceiptText } from "lucide-react";
import { ExpenseKindIcon } from "@/components/expenses/expense-kind-icon";
import { IconDisc } from "@/components/ui/list-row";

export function BillIcon({
	iconKey,
	tone = "paper",
}: {
	iconKey?: string;
	tone?: "paper" | "peach" | "mint";
}) {
	return (
		<IconDisc size={42} tone={tone}>
			{iconKey ? <ExpenseKindIcon iconKey={iconKey} size={20} /> : <ReceiptText size={20} />}
		</IconDisc>
	);
}

export function monthLabel(month: string) {
	const text = formatMonth(month);
	return text.charAt(0).toUpperCase() + text.slice(1);
}

export function shortDate(value: string, today: string) {
	const [, month, day] = value.split("-");
	const label = new Intl.DateTimeFormat("es-CL", { month: "short", timeZone: "UTC" }).format(
		new Date("2000-" + month + "-01T00:00:00Z"),
	);
	return (
		Number(day) +
		" " +
		label.replace(".", "") +
		(value.slice(0, 4) === today.slice(0, 4) ? "" : " " + value.slice(0, 4))
	);
}
