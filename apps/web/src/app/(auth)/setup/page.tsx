import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountCreationForm } from "@/components/auth/account-creation-form";
import { AuthCard, AuthText } from "@/components/auth/auth-card";
import { hasAnyAccount } from "@/lib/db/users";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Configuración inicial" };

export default async function SetupPage() {
	const configured = await hasAnyAccount();
	if (configured.err) throw new Error("Could not check bootstrap status.");
	if (configured.val) redirect("/login");

	return (
		<AuthCard title="Crea tu casa" artwork="mudanza">
			<AuthText>
				Tu cuenta crea la primera casa, la administra y participa en sus gastos. Después podrás
				invitar a las demás personas, asignar roles y retirar accesos sin perder el historial desde
				Ajustes.
			</AuthText>
			<AccountCreationForm kind="setup" />
		</AuthCard>
	);
}
