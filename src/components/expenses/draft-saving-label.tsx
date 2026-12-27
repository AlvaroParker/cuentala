import type { ReactNode } from "react";

/** Both labels take up the same space, so a button keeps its width while it saves. */
export function SavingLabel({ children, saving }: { children: ReactNode; saving: boolean }) {
	return (
		<span className="grid min-w-0">
			<span
				aria-hidden={saving}
				className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-2 ${saving ? "invisible" : ""}`}
			>
				{children}
			</span>
			<span
				aria-hidden={!saving}
				className={`col-start-1 row-start-1 inline-flex items-center justify-center ${saving ? "" : "invisible"}`}
			>
				Guardando…
			</span>
		</span>
	);
}
