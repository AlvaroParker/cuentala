import { PublicPagesProvider } from "@/components/auth/legal-links";
import { getPublicPages } from "@/lib/util/public-pages";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
	return (
		<main className="min-h-screen">
			<PublicPagesProvider pages={getPublicPages()}>{children}</PublicPagesProvider>
		</main>
	);
}
