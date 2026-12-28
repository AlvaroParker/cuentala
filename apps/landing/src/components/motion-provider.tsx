"use client";

import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { PersonColorProvider } from "@cuentala/ui/avatar";
import { colors } from "@/lib/people";

export function MotionProvider({ children }: { children: ReactNode }) {
	return (
		<LazyMotion features={domAnimation} strict>
			<MotionConfig reducedMotion="user" transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}>
				<PersonColorProvider colors={colors}>{children}</PersonColorProvider>
			</MotionConfig>
		</LazyMotion>
	);
}
