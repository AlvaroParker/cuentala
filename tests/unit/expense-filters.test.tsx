// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ExpenseFilters } from "@/components/expenses/expense-filters";
import { ExpenseQuerySchema } from "@/lib/types/expense";
import type { ExpenseKind } from "@/lib/types/expense-kind";
import type { Participant } from "@/lib/types/participant";

const replace = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace }),
}));

const expenseKinds: ExpenseKind[] = [
	{ iconKey: "water", id: "kind-water", name: "Agua", sortOrder: 1 },
];
const participants: Participant[] = [
	{ id: "participant-camila", name: "Camila", slug: "camila", sortOrder: 1 },
];

function renderFilters(rawQuery: Record<string, string> = {}) {
	return render(
		<ExpenseFilters
			canFilterMyPending
			viewer="participant-camila"
			expenseKinds={expenseKinds}
			participants={participants}
			query={ExpenseQuerySchema.parse(rawQuery)}
		/>,
	);
}

describe("expense filters", () => {
	beforeEach(() => {
		replace.mockReset();
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it("enables the first filter change only when the page can apply it", () => {
		const filters = (
			<ExpenseFilters
				canFilterMyPending
				expenseKinds={expenseKinds}
				participants={participants}
				query={ExpenseQuerySchema.parse({ pending: "mine" })}
			/>
		);
		const container = document.createElement("div");
		container.innerHTML = renderToString(filters);
		const form = within(container);
		const remove = form.getByRole("button", { name: "Quitar Estado: Mis pagos pendientes" });
		const controls = [
			remove,
			form.getByRole("button", { name: "Limpiar todo" }),
			form.getByRole("textbox"),
			...form.getAllByRole("combobox"),
		];
		for (const control of controls) expect(control).toBeDisabled();
		document.body.appendChild(container);
		render(filters, { container, hydrate: true });
		for (const control of controls) expect(control).toBeEnabled();
		fireEvent.click(remove);
		expect(replace).toHaveBeenCalledWith("/expenses?pending=all", { scroll: false });
	});

	it("applies select filters immediately while preserving the other filters", () => {
		renderFilters({ page: "3", pageSize: "50", q: "cuenta" });

		fireEvent.change(screen.getByLabelText("Filtrar por categoría"), {
			target: { value: "kind-water" },
		});

		expect(replace).toHaveBeenCalledWith(
			"/expenses?q=cuenta&kind=kind-water&pending=all&pageSize=50",
			{ scroll: false },
		);
		expect(screen.queryByRole("button", { name: "Filtrar" })).not.toBeInTheDocument();
		expect(screen.getByText("Categoría: Agua")).toBeInTheDocument();
	});

	it("debounces text search and applies it immediately on submit", () => {
		vi.useFakeTimers();
		const { container } = renderFilters();
		const search = screen.getByLabelText("Buscar gastos");

		fireEvent.change(search, { target: { value: "luz" } });
		act(() => vi.advanceTimersByTime(349));
		expect(replace).not.toHaveBeenCalled();
		act(() => vi.advanceTimersByTime(1));
		expect(replace).toHaveBeenLastCalledWith("/expenses?q=luz&pending=all", { scroll: false });

		replace.mockClear();
		fireEvent.change(search, { target: { value: "internet" } });
		fireEvent.submit(container.querySelector("form")!);
		expect(replace).toHaveBeenLastCalledWith("/expenses?q=internet&pending=all", {
			scroll: false,
		});
	});

	it("renders human-readable chips and removes one filter at a time", () => {
		renderFilters({
			kind: "kind-water",
			payer: "participant-camila",
			pending: "mine",
			q: "cuenta",
		});

		expect(screen.getByText("Búsqueda: “cuenta”")).toBeInTheDocument();
		expect(screen.getByText("Categoría: Agua")).toBeInTheDocument();
		expect(screen.getByText("Pagó: Camila")).toBeInTheDocument();
		expect(screen.getByText("Estado: Mis pagos pendientes")).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Quitar Categoría: Agua" }));
		expect(replace).toHaveBeenLastCalledWith(
			"/expenses?q=cuenta&payer=participant-camila&pending=mine",
			{ scroll: false },
		);
	});

	it("combines the personal chips with search, dates and pagination size", () => {
		renderFilters({ q: "agua", dateFrom: "2026-01-01", page: "2", pageSize: "10" });
		fireEvent.click(screen.getByRole("button", { name: "Te deben" }));
		expect(replace).toHaveBeenLastCalledWith(
			"/expenses?q=agua&payer=participant-camila&pending=true&dateFrom=2026-01-01&pageSize=10",
			{ scroll: false },
		);
		fireEvent.click(screen.getByRole("button", { name: "Debes" }));
		expect(replace).toHaveBeenLastCalledWith(
			"/expenses?q=agua&pending=mine&dateFrom=2026-01-01&pageSize=10",
			{ scroll: false },
		);
	});

	it.each(["true", "false"])("leaves the chips neutral for household status %s", (pending) => {
		renderFilters({ q: "agua", pending });
		const chips = within(screen.getByRole("group", { name: "Filtrar gastos" }));
		expect(chips.getAllByRole("button", { pressed: false })).toHaveLength(3);
		fireEvent.click(chips.getByRole("button", { name: "Todos" }));
		expect(chips.getByRole("button", { name: "Todos", pressed: true })).toBeVisible();
		expect(replace).toHaveBeenCalledWith("/expenses?q=agua&pending=all", { scroll: false });
	});

	it("clears every filter at once", () => {
		renderFilters({ kind: "kind-water", q: "cuenta" });

		fireEvent.click(screen.getByRole("button", { name: "Limpiar todo" }));

		expect(replace).toHaveBeenLastCalledWith("/expenses?pending=all", { scroll: false });
		expect(screen.queryByText("Filtros activos")).not.toBeInTheDocument();
	});

	it("keeps an explicit payer filter when switching between chips", () => {
		render(
			<ExpenseFilters
				canFilterMyPending
				viewer="participant-ana"
				expenseKinds={expenseKinds}
				participants={participants}
				query={ExpenseQuerySchema.parse({ payer: "participant-camila" })}
				counts={{ all: 12, mine: 2, owed: 0 }}
			/>,
		);
		expect(screen.getByRole("button", { name: /^Todos\s*12$/ })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		expect(screen.getByRole("button", { name: /^Te deben\s*0$/ })).toBeDisabled();
		fireEvent.click(screen.getByRole("button", { name: /^Debes\s*2$/ }));
		expect(replace).toHaveBeenCalledWith("/expenses?payer=participant-camila&pending=mine", {
			scroll: false,
		});
	});
});
