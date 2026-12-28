// @vitest-environment jsdom

import { renderToString } from "react-dom/server";
import { within } from "@testing-library/react";
import { expect, it } from "vitest";
import { Avatar, PersonColorProvider } from "@cuentala/ui/avatar";
import { SplitBar } from "@cuentala/ui/split-bar";
import { personColors } from "@cuentala/ui/person-colors";

it("reserves the first color for the viewer, counts past participants and cycles after five", () => {
	const colors = personColors("me", ["a", "former", "me", "b", "c", "d"]);
	expect([...colors]).toEqual([
		["me", 1],
		["a", 2],
		["former", 3],
		["b", 4],
		["c", 5],
		["d", 1],
	]);
});

it("renders the same colors in reordered splits and avatars before hydration", () => {
	const container = document.createElement("div");
	container.innerHTML = renderToString(
		<PersonColorProvider colors={personColors("me", ["a", "former", "b", "me"])}>
			<Avatar participantId="b" name="Bruno" />
			<SplitBar
				variant="thin"
				parts={[
					{ participantId: "b", name: "Bruno", amountMinor: 12000 },
					{ participantId: "me", name: "Tú", amountMinor: 3000 },
				]}
			/>
		</PersonColorProvider>,
	);
	const elements = within(container);
	expect(elements.getByText("B").style.backgroundColor).toBe("var(--person-4)");
	const [bruno, viewer] = elements.getAllByRole("listitem");
	expect(bruno.style.backgroundColor).toBe("var(--person-4)");
	expect(viewer.style.backgroundColor).toBe("var(--person-1)");
	expect(bruno).toHaveTextContent("Bruno$12.000");
	expect(viewer).toHaveTextContent("Tú$3.000");
});
