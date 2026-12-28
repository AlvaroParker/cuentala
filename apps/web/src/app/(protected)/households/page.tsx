import type { Metadata } from "next";
import { Page } from "@/components/layout/page";
import { HouseholdMain } from "@/components/layout/household-tab-sync";
import Image from "next/image";
import mudanza from "@cuentala/brand/assets/mudanza.webp";
import { FormerHouseholds } from "@/components/departures/former-households";
import { leaveDebts } from "@/components/households/leave-summary";
import { soleMemberships } from "@/lib/db/settings-counts";
import { HouseholdChooser } from "@/components/households/household-chooser";
import { requireAccountPage } from "@/lib/auth/page";
import { listFormerHouseholds } from "@/lib/db/departures";
import { householdDestination } from "@/lib/util/request";

export const metadata: Metadata = { title: "Tus casas" };

interface HouseholdsPageProps {
	searchParams: Promise<{ next?: string | string[] }>;
}

export default async function HouseholdsPage({ searchParams }: HouseholdsPageProps) {
	const context = await requireAccountPage();
	const next = householdDestination((await searchParams).next);
	const memberships = context.kind === "no_household" ? [] : context.memberships;
	const [former, solo, debts] = await Promise.all([
		listFormerHouseholds(context.account.id),
		memberships.length ? soleMemberships(context.account.id) : null,
		Promise.all(memberships.map(leaveDebts)),
	]);
	if (former.err) throw new Error("Could not load former households.");

	const currentHouseholdId = context.kind === "household" ? context.membership.householdId : null;
	if (!memberships.length) {
		return (
			<main className="mx-auto max-w-[660px] px-5 pt-[22px] pb-8 md:pt-10 md:pb-16">
				<div className="flex flex-col items-center gap-3.5 text-center">
					<Image
						src={mudanza}
						unoptimized
						width={420}
						height={291}
						alt=""
						className="h-auto max-w-full mix-blend-multiply"
					/>
					<h1 className="font-display text-[2.0625rem] leading-[1.08] md:text-[2.875rem]">
						Todavía no tienes una casa.
					</h1>
					<p className="text-ink-muted mt-2 text-[.9375rem] md:text-base">
						Si te invitaron, abre el enlace que te enviaron. Si no, crea una casa y luego invita a
						quienes viven contigo.
					</p>
				</div>
				<HouseholdChooser currentHouseholdId={null} memberships={[]} next={next} />
				<FormerHouseholds households={former.val} />
			</main>
		);
	}
	return (
		<HouseholdMain accountId={context.account.id} householdId={currentHouseholdId}>
			<Page
				back={currentHouseholdId ? { href: "/settings", label: "Volver" } : undefined}
				title={
					context.kind === "household_required" ? "¿En qué casa quieres trabajar?" : "Tus casas"
				}
				description="Cada casa tiene sus propios gastos, saldos y permisos. Las aplicaciones siguen ligadas a la casa que elegiste al conectarlas."
			>
				<HouseholdChooser
					currentHouseholdId={currentHouseholdId}
					memberships={memberships.map((membership, index) => ({
						...membership,
						debts: debts[index],
						alone: solo?.ok ? solo.val.has(membership.householdId) : null,
					}))}
					next={next}
				/>
				<FormerHouseholds households={former.val} />
			</Page>
		</HouseholdMain>
	);
}
