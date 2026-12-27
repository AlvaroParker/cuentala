import { Notice } from "@/components/ui/notice";
import Link from "next/link";
import type { DraftBill } from "@/lib/db/bill-links";
import { formatMoney, formatMonth } from "@/lib/util/format";

/** Says which monthly bill the draft is for, and when its amount is not the one of the boleta. */
export function DraftBillNote({
	amountMinor,
	bill,
}: {
	/** The saved amount of the draft. Null while it has none. */
	amountMinor: number | null;
	bill: DraftBill;
}) {
	const different = bill.amountMinor !== null && bill.amountMinor !== amountMinor;
	return (
		<Notice tone={different ? "pending" : "info"} className="my-5">
			<p>
				Este borrador es para{" "}
				<Link
					className="text-accent-strong font-semibold underline underline-offset-4"
					href={`/household/bills?month=${bill.month}`}
				>
					{bill.label} de {formatMonth(bill.month)}
				</Link>
				. Al publicarlo, el gasto queda vinculado a esa cuenta.
			</p>
			{different ? (
				<p className="text-pending-strong mt-1 font-medium">
					La boleta es de {formatMoney(bill.amountMinor!)} y el borrador guardado{" "}
					{amountMinor ? `es de ${formatMoney(amountMinor)}` : "no tiene monto"}. Revisa cuál es el
					correcto antes de publicar.
				</p>
			) : null}
		</Notice>
	);
}
