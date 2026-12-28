import { RotateCw } from "lucide-react";
import Image from "next/image";
import ampolleta from "@cuentala/brand/assets/ampolleta.webp";
import boleta from "@cuentala/brand/assets/boleta.webp";
import type { ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/button";

interface SystemMessageProps {
	title: string;
	description: string;
	children: ReactNode;
	error?: boolean;
}

export function SystemMessage({ title, description, children, error = false }: SystemMessageProps) {
	return (
		<div
			className="mx-auto flex max-w-[1184px] flex-col items-center gap-3 px-5 pt-[78px] pb-16 text-center md:pt-24"
			role={error ? "alert" : undefined}
		>
			<Image
				alt=""
				className="rounded-full"
				src={error ? ampolleta : boleta}
				width={150}
				height={150}
				unoptimized
			/>
			<h1 className="font-display text-[2.0625rem] leading-[1.08] md:text-[2.875rem]">{title}</h1>
			<p className="text-ink-muted mt-2 max-w-[42ch] text-[.9375rem] md:text-base">{description}</p>
			{children}
		</div>
	);
}

interface LoadErrorProps extends Omit<SystemMessageProps, "children" | "error"> {
	retry: () => void;
	label?: string;
	showHome?: boolean;
}

export function LoadError({
	retry,
	label = "Volver a intentar",
	showHome,
	title,
	description,
}: LoadErrorProps) {
	return (
		<SystemMessage error title={title} description={description}>
			<Button onClick={() => retry()}>
				<RotateCw aria-hidden size={19} />
				{label}
			</Button>
			{showHome && (
				<ButtonLink href="/" variant="text">
					Ir a Resumen
				</ButtonLink>
			)}
		</SystemMessage>
	);
}
