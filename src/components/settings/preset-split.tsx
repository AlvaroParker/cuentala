import { SplitBar } from "@/components/ui/split-bar";
import { formatBasisPoints, type SplitPreset } from "@/lib/split-presets";
import { formatCount, formatMoney } from "@/lib/util/format";

interface PresetSplitProps {
	method: SplitPreset["method"];
	members: { participantId: string; value: number | null; error?: string }[];
	names: ReadonlyMap<string, string>;
}

export function PresetSplit({ method, members, names }: PresetSplitProps) {
	// Before the expense has a total there is no proportional width for the remainder.
	if (method === "fixed")
		return (
			<ul aria-label="Reparto" className="grid gap-1.5 text-[.9375rem]">
				{members.map(({ participantId, value, error }) => (
					<li className="flex flex-wrap justify-between gap-2" key={participantId}>
						<span>{names.get(participantId) ?? "Persona no encontrada"}</span>
						<strong>
							{error
								? "Por corregir"
								: value === null
									? "Parte igual del resto"
									: formatMoney(value)}
						</strong>
					</li>
				))}
			</ul>
		);
	return (
		<SplitBar
			parts={members.map(({ participantId, value, error }) => ({
				participantId,
				name: names.get(participantId) ?? "Persona no encontrada",
				amountMinor: method === "equal" ? 1 : (value ?? 0),
				valueLabel: error
					? "Por completar"
					: method === "percentage"
						? formatBasisPoints(value ?? 0)
						: formatCount(value ?? 1, "parte", "partes"),
			}))}
		/>
	);
}
