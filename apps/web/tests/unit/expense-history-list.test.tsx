import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ExpenseHistoryList } from "@/components/expenses/expense-history-list";

it("only shows seconds for events sharing a Santiago calendar minute", () => {
	const entries = ["21:20:48", "21:19:14", "21:19:03", "21:18:59"].map((time, id) => ({
		id,
		at: `2026-12-14T${time}Z`,
		actorName: "Cami",
		title: "Gasto corregido",
		kind: "corrected" as const,
		items: [],
		changes: [],
	}));
	const html = renderToStaticMarkup(<ExpenseHistoryList entries={entries} />);
	expect([...html.matchAll(/<time [^>]+>([^<]+)<\/time>/g)].map((match) => match[1])).toEqual([
		"14 dic 2026, 18:20",
		"14 dic 2026, 18:19:14",
		"14 dic 2026, 18:19:03",
		"14 dic 2026, 18:18",
	]);
});
