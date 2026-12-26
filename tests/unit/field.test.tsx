// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Field } from "@/components/ui/field";

afterEach(cleanup);

it("keeps the input's name, focus and hint when the error replaces its visible label", () => {
	const field = (error?: string) => (
		<Field id="bill" label="Cuenta" error={error} hint="Nombre corto." />
	);
	const { rerender } = render(field());
	const input = screen.getByRole("textbox", { name: "Cuenta" });
	input.focus();
	rerender(field("Escribe un nombre."));
	expect(input).toHaveFocus();
	expect(input).toHaveAccessibleName("Cuenta");
	expect(input).toHaveAccessibleDescription("Escribe un nombre.");
	expect(screen.getByText("Nombre corto.")).toBeVisible();
	expect(input).toBeInvalid();
	rerender(field());
	expect(input).toHaveAccessibleDescription("Nombre corto.");
	expect(input).toBeValid();
});
