import { Figtree, Fraunces } from "next/font/google";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const fraunces = Fraunces({
	variable: "--font-fraunces",
	subsets: ["latin"],
	axes: ["opsz"],
});

/** Set these on `<html>`. The theme reads both variables. */
export const fontVariables = `${figtree.variable} ${fraunces.variable}`;
