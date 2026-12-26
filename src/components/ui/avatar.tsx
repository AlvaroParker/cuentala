"use client";

import { createContext, useContext, type ReactNode } from "react";
import { personColor, type PersonColors } from "@/lib/util/person-colors";
import { cn } from "@/lib/util/cn";

const Colors = createContext<PersonColors>(new Map());

export function PersonColorProvider({
	colors,
	children,
}: {
	colors: PersonColors;
	children: ReactNode;
}) {
	return <Colors value={colors}>{children}</Colors>;
}

export function usePersonColors() {
	return useContext(Colors);
}

interface AvatarProps {
	participantId: string;
	name: string;
	size?: number;
	className?: string;
}

// Decorative initial. Always show the participant’s name beside it.
export function Avatar({ participantId, name, size = 44, className }: AvatarProps) {
	const colors = usePersonColors();
	return (
		<span
			aria-hidden
			className={cn(
				"text-ink inline-grid shrink-0 place-items-center rounded-full leading-none font-bold",
				className,
			)}
			style={{
				backgroundColor: personColor(colors, participantId),
				width: size,
				height: size,
				fontSize: Math.round(size * 0.38),
			}}
		>
			{Array.from(name.trim())[0]?.toLocaleUpperCase("es-CL")}
		</span>
	);
}
