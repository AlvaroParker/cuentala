import type { Metadata } from "next";
import { Page } from "@/components/layout/page";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import { Avatar } from "@/components/ui/avatar";
import { RowList, ListRow } from "@/components/ui/list-row";
import { notFound } from "next/navigation";
import { UnsupportedCurrencyNotice } from "@/components/transfers/notice";
import { TransferForm, UnansweredTransfers } from "@/components/transfers/transfer-form";
import { EmptyState } from "@/components/ui/empty-state";
import { requireHouseholdPage } from "@/lib/auth/page";
import { findBankTransferDetails } from "@/lib/db/bank-accounts";
import { getDashboardSummary } from "@/lib/db/dashboard";
import { previewActorBulkPayment } from "@/lib/services/bulk-payments";
import type { SessionActor } from "@/lib/types/actor";
import { santiagoDate } from "@/lib/util/calendar";
import { expenseCountLabel, formatMoney } from "@/lib/util/format";

export const metadata: Metadata = { title: "Registrar pago" };

async function RecipientChoice({ actor }: { actor: SessionActor }) {
	const summary = await getDashboardSummary({
		currentParticipantId: actor.participantId,
		householdId: actor.householdId,
	});
	if (summary.err) throw new Error("Could not load debts.");
	const debts = summary.val.debtsByParticipant.filter(
		({ amountOwedMinor, unsupportedCurrency }) => amountOwedMinor > 0 && !unsupportedCurrency,
	);
	const blocked = summary.val.debtsByParticipant.some((debt) => debt.unsupportedCurrency);
	if (!debts.length) {
		if (blocked) return <UnsupportedCurrencyNotice />;
		return (
			<EmptyState
				description="Cuando tengas gastos pendientes con alguien, podrás registrar aquí lo que le transferiste."
				illustration="boleta"
				title="No le debes a nadie"
			/>
		);
	}
	return (
		<section aria-labelledby="transfer-recipient">
			{blocked ? (
				<div className="mb-5">
					<UnsupportedCurrencyNotice />
				</div>
			) : null}
			<h2 className="text-ink-muted -mt-3 mb-5 md:-mt-6 md:mb-7" id="transfer-recipient">
				¿A quién le transferiste?
			</h2>
			<RowList>
				{debts.map(({ amountOwedExpenseCount, amountOwedMinor, participant }) => (
					<ListRow
						key={participant.id}
						href={`/transfers/new?to=${encodeURIComponent(participant.id)}`}
						leading={<Avatar participantId={participant.id} name={participant.name} size={48} />}
						title={participant.name}
						description={`Le debes ${expenseCountLabel(amountOwedExpenseCount)}`}
						amount={formatMoney(amountOwedMinor)}
						chevron
					/>
				))}
			</RowList>
		</section>
	);
}

async function TransferTo({ actor, recipientId }: { actor: SessionActor; recipientId: string }) {
	const [debt, bankTransferDetails] = await Promise.all([
		previewActorBulkPayment(recipientId, actor),
		findBankTransferDetails(actor.householdId, recipientId),
	]);
	if (debt.err || bankTransferDetails.err) throw new Error("Could not load debt.");
	const unsupportedCurrency = debt.val.kind === "unsupported_currency";
	if (debt.val.kind !== "preview" && !unsupportedCurrency) notFound();
	// Another currency only leaves room to retry an attempt, which keeps its own recipient name.
	const preview = debt.val.kind === "preview" ? debt.val.preview : null;
	const obligations = preview?.obligations ?? [];
	return (
		<TransferForm
			bankTransferDetails={bankTransferDetails.val}
			expenses={obligations.toReversed()}
			key={recipientId}
			recipient={{ id: recipientId, name: preview?.paidToParticipant.name ?? "" }}
			today={santiagoDate()}
			unapplied={preview?.unapplied ?? null}
			unsupportedCurrency={unsupportedCurrency}
		/>
	);
}

export default async function NewTransferPage({
	searchParams,
}: {
	searchParams: Promise<{ to?: string | string[] }>;
}) {
	const { actor } = await requireHouseholdPage();
	const { to } = await searchParams;
	const recipientId = typeof to === "string" && to ? to : null;
	return (
		<HouseholdMain accountId={actor.userId} householdId={actor.householdId}>
			<Page
				title="Registrar pago"
				task={!!recipientId}
				width={recipientId ? 1184 : 680}
				back={{ href: recipientId ? "/" : "/transfers", label: "Volver" }}
			>
				{recipientId ? (
					<TransferTo actor={actor} recipientId={recipientId} />
				) : (
					<>
						<UnansweredTransfers />
						<RecipientChoice actor={actor} />
					</>
				)}
			</Page>
		</HouseholdMain>
	);
}
