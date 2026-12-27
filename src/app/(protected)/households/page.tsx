import type { Metadata } from "next";
import Image from "next/image";
import { FormerHouseholds } from "@/components/departures/former-households";
import { HouseholdChooser } from "@/components/households/household-chooser";
import { requireAccountPage } from "@/lib/auth/page";
import { listFormerHouseholds } from "@/lib/db/departures";
import { safeLocalPath } from "@/lib/util/request";

export const metadata: Metadata = { title: "Tus casas" };

interface HouseholdsPageProps {
	searchParams: Promise<{ next?: string | string[] }>;
}

export default async function HouseholdsPage({ searchParams }: HouseholdsPageProps) {
	const context = await requireAccountPage();
	const next = safeLocalPath((await searchParams).next);
	const former = await listFormerHouseholds(context.account.id);
	if (former.err) throw new Error("Could not load former households.");
	const memberships = context.kind === "no_household" ? [] : context.memberships;
	const currentHouseholdId = context.kind === "household" ? context.membership.householdId : null;
	if (!memberships.length) {
		return (
			<main className="mx-auto max-w-[660px] px-5 pt-[22px] pb-8 md:pt-10 md:pb-16">
				<div className="flex flex-col items-center gap-3.5 text-center">
					<Image
						src="/mudanza.webp"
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
				<HouseholdChooser currentHouseholdId={null} memberships={memberships} next={next} />
				<FormerHouseholds households={former.val} />
			</main>
		);
	}
	return (
		<main className="px-4 py-7 sm:px-7 lg:px-12 lg:py-11">
			<div className="mx-auto max-w-3xl">
				<p className="text-accent-strong text-xs font-bold tracking-[0.18em] uppercase">
					Tus casas
				</p>
				<h1 className="font-display mt-2 text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">
					{context.kind === "household_required"
						? "¿En qué casa quieres trabajar?"
						: "Cada casa, con sus propias cuentas."}
				</h1>
				<p className="text-ink-muted mt-3 max-w-2xl text-sm leading-6">
					Tus gastos, saldos y permisos son independientes en cada casa. Las aplicaciones conectadas
					siguen ligadas a la casa que elegiste al conectarlas.
				</p>
				<HouseholdChooser
					currentHouseholdId={currentHouseholdId}
					memberships={memberships}
					next={next}
				/>
				<FormerHouseholds households={former.val} />
			</div>
		</main>
	);
}
