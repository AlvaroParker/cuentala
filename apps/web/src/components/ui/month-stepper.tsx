import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@cuentala/ui/cn";

type Step = string | (() => void) | null;
interface MonthStepperProps {
	label: string;
	onChoose?: () => void;
	disabled?: boolean;
	previous: Step;
	next: Step;
	className?: string;
}

function StepControl({ step, forward = false }: { step: Step; forward?: boolean }) {
	const Icon = forward ? ChevronRight : ChevronLeft;
	const label = forward ? "Mes siguiente" : "Mes anterior";
	const style =
		"grid size-[44px] shrink-0 place-items-center rounded-full hover:bg-blush active:scale-[.98] disabled:text-ink-faint";
	const icon = <Icon aria-hidden size={20} />;
	return typeof step === "string" ? (
		<Link href={step} className={style} aria-label={label}>
			{icon}
		</Link>
	) : (
		<button
			type="button"
			className={style}
			aria-label={label}
			disabled={!step}
			onClick={step ?? undefined}
		>
			{icon}
		</button>
	);
}

export function MonthStepper({
	label,
	previous,
	next,
	className,
	onChoose,
	disabled,
}: MonthStepperProps) {
	return (
		<div
			className={cn(
				"bg-paper-strong inline-flex w-full max-w-full items-center justify-between gap-1 rounded-[26px] p-1 text-[.9375rem] font-bold md:w-auto",
				className,
			)}
		>
			<StepControl step={disabled ? null : previous} />
			<span
				aria-live="polite"
				className="min-w-0 text-center [overflow-wrap:anywhere] md:min-w-[142px]"
			>
				{onChoose ? (
					<button
						type="button"
						aria-label={"Cambiar mes, " + label}
						className="hover:bg-blush min-h-11 w-full rounded-full"
						onClick={onChoose}
						disabled={disabled}
					>
						{label}
					</button>
				) : (
					label
				)}
			</span>
			<StepControl step={disabled ? null : next} forward />
		</div>
	);
}
