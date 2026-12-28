import type { Metadata } from "next";
import { ButtonLink } from "@cuentala/ui/button";
import { AuthLayout } from "@/components/auth/auth-layout";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { SessionUnavailable } from "@/components/auth/auth-card";
import { Notice } from "@/components/ui/notice";
import { LoginForm } from "@/components/auth/login-form";
import { getSessionPolicy } from "@/lib/auth/session-policy";
import { getRegistrationMode } from "@/lib/db/bindings";
import { hasAnyAccount } from "@/lib/db/users";
import { safeLocalPath, withCallback } from "@/lib/util/request";

export const metadata: Metadata = { title: "Ingresar" };
export const dynamic = "force-dynamic";

interface LoginPageProps {
	searchParams: Promise<{ callbackUrl?: string | string[]; cuenta?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
	const configured = await hasAnyAccount();
	if (configured.err) return <SessionUnavailable />;
	if (!configured.val) redirect("/setup");
	const session = await auth();
	if (session?.storageUnavailable) return <SessionUnavailable />;
	const query = await searchParams;
	const callbackUrl = safeLocalPath(query.callbackUrl);
	if (session?.user) redirect(/^\/login\/*(?:[?#]|$)/.test(callbackUrl) ? "/" : callbackUrl);

	return (
		<AuthLayout>
			{query.cuenta === "eliminada" && (
				<Notice className="mb-6" tone="success">
					Eliminamos tu cuenta y cerramos tus sesiones.
				</Notice>
			)}
			<h1 className="font-display text-[2.25rem] leading-[1.08] md:text-[2.875rem]">
				Qué bueno verte.
			</h1>
			<p className="text-ink-muted mt-3.5 mb-5 text-[1.0625rem]">
				Entra para ver las cuentas de tu casa.
			</p>
			<LoginForm callbackUrl={callbackUrl} sessionPolicy={getSessionPolicy()} />
			<div className="border-line text-ink-muted mt-3.5 border-t pt-4 text-[.9375rem]">
				<p>¿Te invitaron a una casa? Abre el enlace que te enviaron para unirte.</p>
				{getRegistrationMode() === "public" && (
					<p className="mt-2">
						¿Quieres iniciar una casa nueva?{" "}
						<ButtonLink href={withCallback("/register", callbackUrl)} variant="text" arrow>
							Crea tu casa
						</ButtonLink>
					</p>
				)}
			</div>
		</AuthLayout>
	);
}
