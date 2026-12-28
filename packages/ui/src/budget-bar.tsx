interface BudgetBarProps {
	spentMinor: number;
	/** Bills that are still expected this month. */
	pendingMinor: number;
	limitMinor: number | null;
}

/** Decorative. Show the same amounts as text beside it. A `group/bar` parent adds the hover state. */
export function BudgetBar({ spentMinor, pendingMinor, limitMinor }: BudgetBarProps) {
	// Without a limit there is nothing to fill, and a full bar would look like a reached one.
	if (limitMinor === null)
		return (
			<div
				aria-hidden
				className="border-control group-hover/bar:border-ink mt-[13px] mb-1 border-t border-dashed"
			/>
		);
	const over = spentMinor > limitMinor;
	const total = Math.max(spentMinor + pendingMinor, limitMinor, 1);
	return (
		<div
			aria-hidden
			className="bg-paper-strong group-hover/bar:outline-control mt-[9px] flex h-[9px] overflow-hidden rounded-full group-hover/bar:outline-1 group-hover/bar:outline-offset-2"
		>
			<span
				className={over ? "bg-danger" : "bg-ink"}
				style={{ width: (spentMinor / total) * 100 + "%" }}
			/>
			<span className="bg-person-1" style={{ width: (pendingMinor / total) * 100 + "%" }} />
		</div>
	);
}
