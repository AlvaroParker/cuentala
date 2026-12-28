import { personColors } from "@cuentala/ui/person-colors";

/** A made-up house. No real person or expense appears on this page. */
export const people = [
	{ id: "cami", name: "Cami" },
	{ id: "nico", name: "Nico" },
	{ id: "vale", name: "Vale" },
	{ id: "seba", name: "Seba" },
	{ id: "javi", name: "Javi" },
] as const;

export type PersonId = (typeof people)[number]["id"];

export const names: ReadonlyMap<string, string> = new Map(people.map(({ id, name }) => [id, name]));

export const colors = personColors(
	people[0].id,
	people.map(({ id }) => id),
);
