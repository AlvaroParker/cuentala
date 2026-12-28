import type { Metadata } from "next";
import { RegistrationPanel } from "@/components/auth/registration-panel";
import { safeLocalPath } from "@/lib/util/request";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Crear una casa" };

interface RegisterPageProps {
	searchParams: Promise<{ callbackUrl?: string | string[] }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
	return <RegistrationPanel callbackUrl={safeLocalPath((await searchParams).callbackUrl)} />;
}
