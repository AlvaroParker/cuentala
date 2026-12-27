"use client";

import { Check, ChevronDown, Plus } from "lucide-react";
import { useId, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { Participant } from "@/lib/types/participant";
import { cn } from "@/lib/util/cn";

interface PeoplePickerProps {
	/** Without a default, this is the whole expense's own list. */
	defaultIds?: string[];
	viewerId?: string;
	mixed?: boolean;
	single?: boolean;
	lockedId?: string;
	onCancel: () => void;
	onConfirm: (participantIds: string[] | undefined) => void;
	participants: Participant[];
	title: string;
	value: string[] | undefined;
}

export function PeoplePicker({
	defaultIds,
	viewerId,
	mixed,
	single,
	lockedId,
	onCancel,
	onConfirm,
	participants,
	title,
	value,
}: PeoplePickerProps) {
	const id = useId();
	const [choice, setChoice] = useState<{ people: string[] | undefined } | null>(null);
	const undecided = mixed && !choice;
	const people = choice ? choice.people : value;
	const everyone = !undecided && people === undefined;
	const checkedIds = undecided ? [] : (people ?? defaultIds ?? []);
	const count = checkedIds.length;
	const emptyLine = !!defaultIds && !!choice && !count;
	function confirm() {
		if (emptyLine) return;
		if (choice) onConfirm(choice.people);
		else onCancel();
	}
	function toggle(person: string, checked: boolean) {
		const current = checkedIds;
		const next = single
			? [person]
			: checked
				? [...current, person]
				: current.filter((key) => key !== person);
		setChoice({ people: next });
	}

	return (
		<Dialog
			size="lg"
			open
			title={title}
			onClose={onCancel}
			actions={
				<Button disabled={emptyLine} onClick={confirm}>
					Listo
				</Button>
			}
		>
			<div
				onKeyDown={(event) => {
					if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
						event.preventDefault();
						event.stopPropagation();
						confirm();
					}
				}}
			>
				{!single && (
					<div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
						<p
							className="text-ink-muted min-w-0 text-[.9375rem] [overflow-wrap:anywhere]"
							role="status"
						>
							{undecided
								? "Ahora tienen personas distintas. Elige para todas."
								: count === 1
									? "1 persona elegida"
									: `${count} personas elegidas`}
						</p>
						<Button
							variant="text"
							aria-pressed={everyone}
							onClick={() =>
								setChoice({
									people: defaultIds === undefined ? participants.map((p) => p.id) : undefined,
								})
							}
						>
							Todos
						</Button>
					</div>
				)}
				<div className="border-line divide-line divide-y border-y">
					{participants.map(({ id: person, name }, index) => {
						const selected = checkedIds.includes(person);
						return (
							<label
								key={person}
								className="hover:bg-paper flex min-h-[60px] cursor-pointer items-center gap-3 py-2.5 font-bold has-disabled:cursor-not-allowed"
							>
								<span className="relative flex shrink-0">
									<input
										type={single ? "radio" : "checkbox"}
										name={single ? id : undefined}
										value={person}
										checked={selected}
										disabled={person === lockedId}
										data-dialog-initial-focus={index === 0 || undefined}
										onChange={(event) => toggle(person, event.target.checked)}
										className={cn(
											"border-control bg-surface checked:border-ink size-6 cursor-pointer appearance-none border-[1.5px] disabled:opacity-60 forced-colors:appearance-auto",
											single ? "rounded-full checked:border-[7px]" : "checked:bg-ink rounded-[7px]",
										)}
									/>
									{selected && !single && (
										<Check
											aria-hidden
											size={16}
											className="text-surface pointer-events-none absolute top-1 left-1 forced-colors:hidden"
										/>
									)}
								</span>
								<Avatar participantId={person} name={name} size={40} />
								<span className="min-w-0 [overflow-wrap:anywhere]">
									{name}
									{person === viewerId ? " (tú)" : ""}
								</span>
							</label>
						);
					})}
				</div>
			</div>
		</Dialog>
	);
}

export function ExpensePeople({
	people,
	selected,
	error,
	single = false,
	locked,
	lockedId,
	onChange,
}: {
	people: Participant[];
	selected: string[];
	error?: string;
	single?: boolean;
	locked: boolean;
	lockedId?: string;
	onChange: (id: string, checked: boolean) => void;
}) {
	const [open, setOpen] = useState(false);
	const id = single ? "paidByParticipantId" : "participantIds";
	const title = single ? "¿Quién pagó?" : "¿Entre quiénes se divide?";
	const many = people.length > 6;
	const longest = Math.max(0, ...people.map((person) => person.name.length));
	const labels = people.filter((p) => selected.includes(p.id)).map((p) => p.name);
	return (
		<fieldset
			className="@container/people min-w-0"
			id={id}
			aria-label={title}
			aria-invalid={!!error}
			aria-describedby={error ? id + "-error" : undefined}
		>
			<legend className="mb-2 text-[.9375rem] leading-[1.4] font-bold">
				<span className={error ? "sr-only" : undefined}>{title}</span>
				<span className="text-danger" id={id + "-error"} aria-live="polite">
					{error}
				</span>
			</legend>
			{many ? (
				<>
					<Button
						variant="secondary"
						className="w-full justify-between rounded-xl text-left"
						aria-haspopup="dialog"
						aria-expanded={open}
						disabled={locked}
						onClick={() => setOpen(true)}
					>
						<span className="truncate">
							{labels.length ? new Intl.ListFormat("es-CL").format(labels) : "Elegir"}
						</span>
						<ChevronDown aria-hidden size={18} />
					</Button>
					{open && (
						<PeoplePicker
							participants={people}
							value={selected}
							title={title}
							single={single}
							lockedId={lockedId}
							onCancel={() => setOpen(false)}
							onConfirm={(ids) => {
								setOpen(false);
								if (!ids) return;
								if (single) {
									onChange(ids[0], true);
									return;
								}
								for (const p of people)
									if (ids.includes(p.id) !== selected.includes(p.id))
										onChange(p.id, ids.includes(p.id));
							}}
						/>
					)}
				</>
			) : (
				<div
					className={cn(
						"grid min-w-0 gap-2",
						people.length === 1 || longest > 32
							? "grid-cols-1"
							: people.length === 2 || people.length === 4 || longest > 12
								? "grid-cols-2"
								: "grid-cols-3",
						// Three columns only while the longest name fits whole beside its icon.
						longest > 4 && longest <= 18 && "@max-[19rem]/people:grid-cols-2",
						longest > 8 && longest <= 18 && "@max-[26rem]/people:grid-cols-2",
						longest > 18 && "@max-[26rem]/people:grid-cols-1",
						"@max-[14rem]/people:grid-cols-1",
					)}
				>
					{people.map((person) => {
						const checked = selected.includes(person.id);
						return (
							<label
								key={person.id}
								className={cn(
									"has-focus-visible:outline-danger relative flex min-h-12 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-1.5 py-1.5 text-center text-[.9375rem] leading-[1.25] font-bold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-disabled:cursor-not-allowed has-disabled:opacity-70 max-[340px]:gap-0.5",
									longest > 18 && "px-5",
									checked
										? single
											? "bg-ink text-surface border-ink hover:bg-accent-strong"
											: "bg-blush border-ink hover:bg-blush-strong"
										: "bg-paper-strong hover:bg-blush border-transparent",
								)}
							>
								<input
									type={single ? "radio" : "checkbox"}
									checked={checked}
									disabled={locked || person.id === lockedId}
									className="absolute inset-0 size-full cursor-[inherit] opacity-0"
									name={single ? id : undefined}
									value={person.id}
									aria-invalid={!!error}
									aria-describedby={error ? id + "-error" : undefined}
									onChange={(event) => onChange(person.id, event.target.checked)}
								/>
								{!single &&
									(checked ? <Check aria-hidden size={17} /> : <Plus aria-hidden size={17} />)}
								<span className="min-w-0 [overflow-wrap:anywhere]">{person.name}</span>
							</label>
						);
					})}
				</div>
			)}
		</fieldset>
	);
}
