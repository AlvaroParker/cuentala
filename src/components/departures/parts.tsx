import type { ReactNode } from "react";
import type { AccountTransfer } from "@/lib/types/departure";
import { comparableName, withoutDepartureNote } from "@/lib/util/participant-names";
import { Notice } from "@/components/ui/notice";
import { formatMoney as money } from "@/lib/util/format";

/** How much of an older payment was rebuilt, kept short: the full story is on the transfer. */
export function reconstructionNote({
	amountMinor,
	evidence,
	originalAmountMinor,
}: Pick<AccountTransfer, "amountMinor" | "evidence" | "originalAmountMinor">) {
	if (evidence !== "reconstructed" && evidence !== "reconstructed_unverified") return null;
	const rebuilt = "Reconstruida de pagos anteriores";
	if (evidence === "reconstructed" || originalAmountMinor === undefined) return `${rebuilt}.`;
	if (originalAmountMinor === null) return `${rebuilt}. No se conoce el monto original.`;
	return originalAmountMinor === amountMinor
		? `${rebuilt}.`
		: `${rebuilt}. Solo hay registro de ${money(amountMinor)}.`;
}

export const disclosure = "min-h-12 cursor-pointer py-3 font-bold hover:underline";
export const linkStyle =
	"text-accent-strong font-semibold underline decoration-line-strong underline-offset-4 hover:decoration-accent focus-visible:outline-accent";

export function ErrorMessage({ children, className }: { children: ReactNode; className?: string }) {
	return (
		<Notice tone="danger" role="alert" className={className}>
			{children}
		</Notice>
	);
}

export interface Names {
	/** The person whose accounts these are. */
	subjectId: string;
	people: { id: string; name: string }[];
	viewerId: string;
}

export function nameOf({ people, viewerId, subjectId }: Names, id: string): string {
	if (id === viewerId) return "Tú";
	const full = people.find((person) => person.id === id)?.name ?? "Alguien de la casa";
	// The departure header already states when this person lost access.
	if (id !== subjectId) return full;
	const name = withoutDepartureNote(full);
	if (name === full) return name;
	return people.some(
		(person) => person.id !== id && comparableName(person.name) === comparableName(name),
	)
		? full
		: name;
}

/** Keep roster numbering and distinguish a former namesake from a current one. */
export function rowName(names: Names, id: string) {
	const full = nameOf(names, id);
	const name = withoutDepartureNote(full);
	return full === name ? (
		name
	) : (
		<>
			{name} <span className="sr-only">(exintegrante)</span>
		</>
	);
}

/** A different former participant has no page-level note of their own. */
export function formerParty(names: Names, id: string) {
	if (id === names.subjectId || id === names.viewerId) return null;
	const full = nameOf(names, id);
	const name = withoutDepartureNote(full);
	return name === full ? null : `${name} ya no está en la casa`;
}

export function paymentTitle(
	names: Names,
	{ debtorId, creditorId }: Pick<AccountTransfer, "debtorId" | "creditorId">,
) {
	if (debtorId === names.viewerId) return <>Le pagaste a {rowName(names, creditorId)}</>;
	if (creditorId === names.viewerId) return <>{rowName(names, debtorId)} te pagó</>;
	return (
		<>
			{rowName(names, debtorId)} le pagó a {rowName(names, creditorId)}
		</>
	);
}

const owes = {
	agreed: { mine: "Quedaste debiéndole", others: "quedó debiéndole", toMe: "quedó debiéndote" },
	closed: { mine: "Le habrías debido", others: "le habría debido", toMe: "te habría debido" },
	proposed: { mine: "Le deberás", others: "le deberá", toMe: "te deberá" },
};

/** Who owes whom: "Ana le deberá a Beto $5.000", told from the reader's side. */
export function debtSentence(
	names: Names,
	{ creditorId, debtorId }: { creditorId: string; debtorId: string },
	amount: string,
	moment: keyof typeof owes,
): string {
	const { mine, others, toMe } = owes[moment];
	if (creditorId === names.viewerId) return `${nameOf(names, debtorId)} ${toMe} ${amount}`;
	const creditor = nameOf(names, creditorId);
	return debtorId === names.viewerId
		? `${mine} a ${creditor} ${amount}`
		: `${nameOf(names, debtorId)} ${others} a ${creditor} ${amount}`;
}
