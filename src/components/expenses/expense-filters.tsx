"use client";

import { LoaderCircle, Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
	type CSSProperties,
	type FormEvent,
	useEffect,
	useRef,
	useState,
	useTransition,
} from "react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import { FilterChips } from "@/components/ui/filter-chips";
import { Panel } from "@/components/ui/panel";
import { useHydrated } from "@/components/ui/use-hydrated";
import type { ExpenseChipCounts } from "@/lib/db/expenses";
import type { ExpenseQuery } from "@/lib/types/expense";
import type { ExpenseKind } from "@/lib/types/expense-kind";
import type { Participant } from "@/lib/types/participant";

const SEARCH_DEBOUNCE_MS = 350;

interface FilterValues {
	dateFrom: string;
	dateTo: string;
	kind: string;
	payer: string;
	pending: "" | "false" | "mine" | "true";
	q: string;
}

interface ActiveFilter {
	key: keyof FilterValues;
	label: string;
}

function valuesFromQuery(query: ExpenseQuery): FilterValues {
	return {
		dateFrom: query.dateFrom ?? "",
		dateTo: query.dateTo ?? "",
		kind: query.kind ?? "",
		payer: query.payer ?? "",
		pending: query.pending === undefined ? "" : (String(query.pending) as FilterValues["pending"]),
		q: query.q ?? "",
	};
}

export function ExpenseFilters({
	canFilterMyPending,
	counts,
	viewer,
	expenseKinds,
	participants,
	query,
}: {
	canFilterMyPending: boolean;
	counts?: ExpenseChipCounts;
	viewer?: string;
	expenseKinds: ExpenseKind[];
	participants: Pick<Participant, "id" | "name">[];
	query: ExpenseQuery;
}) {
	const router = useRouter();
	const hydrated = useHydrated();
	const initialValues = valuesFromQuery(query);
	const [values, setValues] = useState(initialValues);
	const [appliedValues, setAppliedValues] = useState(initialValues);
	const [pending, startTransition] = useTransition();
	// All three counts can shrink during live search. Keep the widest result
	// seen on this page so that the chip under the pointer stays in place.
	const digits = Math.max(2, String(counts?.all ?? 0).length);
	const [countWidth, setCountWidth] = useState(digits);
	if (digits > countWidth) setCountWidth(digits);
	const [expanded, setExpanded] = useState(
		Boolean(
			query.kind ||
			query.payer ||
			query.pending !== undefined ||
			query.dateFrom ||
			query.dateTo ||
			query.q,
		),
	);
	const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const [source, setSource] = useState(query);
	// Reconcile back/forward navigation without remounting the search control.
	if (source !== query) {
		setSource(query);
		if (!pending && values.q === appliedValues.q) {
			setValues(initialValues);
			setAppliedValues(initialValues);
		}
	}

	useEffect(
		() => () => {
			if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
		},
		[],
	);

	function clearSearchTimer() {
		if (!searchTimerRef.current) return;
		clearTimeout(searchTimerRef.current);
		searchTimerRef.current = null;
	}

	function navigate(nextValues: FilterValues) {
		clearSearchTimer();
		setValues(nextValues);
		setAppliedValues(nextValues);
		const params = new URLSearchParams();
		const search = nextValues.q.trim();
		if (search) params.set("q", search);
		if (nextValues.kind) params.set("kind", nextValues.kind);
		if (nextValues.payer) params.set("payer", nextValues.payer);
		params.set("pending", nextValues.pending || "all");
		if (nextValues.dateFrom) params.set("dateFrom", nextValues.dateFrom);
		if (nextValues.dateTo) params.set("dateTo", nextValues.dateTo);
		if (query.pageSize !== 25) params.set("pageSize", String(query.pageSize));
		const href = params.size ? `/expenses?${params}` : "/expenses";
		startTransition(() => router.replace(href, { scroll: false }));
	}

	function updateFilter(key: Exclude<keyof FilterValues, "q">, value: string) {
		const nextValues = { ...values, [key]: value } as FilterValues;
		navigate(nextValues);
	}

	function updateSearch(q: string) {
		const nextValues = { ...values, q };
		setValues(nextValues);
		clearSearchTimer();
		searchTimerRef.current = setTimeout(() => navigate(nextValues), SEARCH_DEBOUNCE_MS);
	}

	function submitSearch(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		navigate(values);
	}

	function clearFilter(key: keyof FilterValues) {
		navigate({ ...values, [key]: "" });
	}

	function clearAllFilters() {
		navigate({ dateFrom: "", dateTo: "", kind: "", payer: "", pending: "", q: "" });
	}

	const activeFilters: ActiveFilter[] = [];
	if (appliedValues.dateFrom)
		activeFilters.push({ key: "dateFrom", label: `Desde: ${appliedValues.dateFrom}` });
	if (appliedValues.dateTo)
		activeFilters.push({ key: "dateTo", label: `Hasta: ${appliedValues.dateTo}` });
	if (appliedValues.q.trim()) {
		activeFilters.push({ key: "q", label: `Búsqueda: “${appliedValues.q.trim()}”` });
	}
	if (appliedValues.kind) {
		const kind = expenseKinds.find((item) => item.id === appliedValues.kind);
		activeFilters.push({ key: "kind", label: `Categoría: ${kind?.name ?? appliedValues.kind}` });
	}
	if (appliedValues.payer) {
		const participant = participants.find((item) => item.id === appliedValues.payer);
		activeFilters.push({
			key: "payer",
			label: `Pagó: ${participant?.name ?? appliedValues.payer}`,
		});
	}
	if (appliedValues.pending) {
		const statusLabels = {
			false: "Todo reembolsado",
			mine: "Mis pagos pendientes",
			true: "Con pendientes",
		};
		activeFilters.push({
			key: "pending",
			label: `Estado: ${statusLabels[appliedValues.pending]}`,
		});
	}

	const owed = viewer && values.pending === "true" && values.payer === viewer;
	const chip = owed ? "owed" : values.pending === "mine" ? "mine" : "all";
	function chooseChip(value: string) {
		navigate({
			...values,
			payer: value === "owed" && viewer ? viewer : owed ? "" : values.payer,
			pending: value === "owed" ? "true" : value === "mine" ? "mine" : "",
		});
	}
	return (
		<form
			method="get"
			style={{ "--count-width": `${countWidth}ch` } as CSSProperties}
			onSubmit={submitSearch}
			aria-busy={!hydrated || pending}
			className="-mt-0.5 mb-3.5 grid min-w-0 gap-3 md:-mt-1.5 md:mb-[22px]"
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				{canFilterMyPending && viewer && (
					<FilterChips
						label="Filtrar gastos"
						className="max-[380px]:[&_button]:px-3 [&_span]:min-w-(--count-width)"
						options={[
							{ value: "all", label: "Todos", count: counts?.all, disabled: !hydrated },
							{ value: "mine", label: "Debes", count: counts?.mine, disabled: !hydrated },
							{
								value: "owed",
								label: "Te deben",
								count: counts?.owed,
								disabled: !hydrated || Boolean(values.payer && values.payer !== viewer),
							},
						]}
						value={chip}
						onChange={chooseChip}
					/>
				)}
				<div className="flex min-w-0 flex-[1_1_300px] flex-wrap items-center justify-end gap-3">
					<label className="field border-control bg-surface hover:border-ink flex min-h-[46px] min-w-0 flex-[1_1_170px] items-center gap-2 rounded-xl border px-[13px] md:max-w-[340px]">
						{pending ? (
							<LoaderCircle aria-hidden className="animate-spin" size={19} />
						) : (
							<Search aria-hidden size={19} />
						)}
						<span className="grid min-w-0 flex-1 items-center py-1 text-base leading-[1.3]">
							<input
								className="peer col-start-1 row-start-1 w-full bg-transparent"
								disabled={!hydrated}
								name="q"
								aria-label="Buscar gastos"
								maxLength={120}
								onChange={(event) => updateSearch(event.target.value)}
								placeholder=" "
								value={values.q}
							/>
							<span
								aria-hidden
								className="text-ink-muted pointer-events-none invisible col-start-1 row-start-1 [overflow-wrap:anywhere] peer-placeholder-shown:visible"
							>
								Buscar por nombre o descripción
							</span>
						</span>
					</label>
					<Button
						aria-controls="expense-options"
						aria-expanded={expanded}
						disabled={!hydrated}
						size="sm"
						variant="secondary"
						onClick={() => setExpanded(!expanded)}
					>
						<SlidersHorizontal aria-hidden size={18} />
						Filtros
					</Button>
				</div>
			</div>
			<Panel
				id="expense-options"
				hidden={!expanded}
				className="px-5 py-[18px] md:px-5 md:py-[18px]"
			>
				<div className="grid min-w-0 gap-3 md:grid-cols-3">
					<SelectField
						label="Categoría"
						id="filter-kind"
						aria-label="Filtrar por categoría"
						disabled={!hydrated}
						name="kind"
						onChange={(event) => updateFilter("kind", event.target.value)}
						value={values.kind}
					>
						<option value="">Cualquier categoría</option>
						{expenseKinds.map((kind) => (
							<option key={kind.id} value={kind.id}>
								{kind.name}
							</option>
						))}
					</SelectField>
					<SelectField
						id="filter-payer"
						label="Quién pagó"
						aria-label="Filtrar por quién pagó"
						disabled={!hydrated}
						name="payer"
						onChange={(event) => updateFilter("payer", event.target.value)}
						value={values.payer}
					>
						<option value="">Cualquier persona</option>
						{participants.map((participant) => (
							<option key={participant.id} value={participant.id}>
								{participant.name}
							</option>
						))}
					</SelectField>
					<SelectField
						id="filter-status"
						label="Estado"
						aria-label="Filtrar por estado"
						disabled={!hydrated}
						name="pending"
						onChange={(event) => updateFilter("pending", event.target.value)}
						value={values.pending}
					>
						<option value="">Cualquier estado</option>
						<option value="true">Con pendientes</option>
						{canFilterMyPending && <option value="mine">Mis pagos pendientes</option>}
						<option value="false">Todo reembolsado</option>
					</SelectField>
				</div>
			</Panel>
			{activeFilters.length > 0 && (
				<div className="flex flex-wrap items-center gap-1.5">
					<span className="sr-only">Filtros activos</span>
					{activeFilters.map((filter) => (
						<Button
							key={filter.key}
							aria-label={`Quitar ${filter.label}`}
							disabled={!hydrated}
							size="sm"
							variant="ghost"
							className="bg-paper-strong hover:bg-blush"
							onClick={() => clearFilter(filter.key)}
						>
							{filter.label}
							<X aria-hidden size={16} />
						</Button>
					))}
					<Button disabled={!hydrated} variant="text" onClick={clearAllFilters}>
						Limpiar todo
					</Button>
				</div>
			)}
			<p aria-live="polite" className="sr-only">
				{pending ? "Actualizando resultados…" : ""}
			</p>
		</form>
	);
}
