import { AuthLayout } from "@/components/auth/auth-layout";
import { Skeleton } from "@/components/ui/skeleton";

export default function SetupLoading() {
	return (
		<AuthLayout artwork="mudanza">
			<div aria-busy="true" aria-label="Cargando configuración" className="grid gap-3">
				<Skeleton className="h-11 w-60" />
				<Skeleton className="mb-3 h-16" />
				{[0, 1, 2, 3, 4, 5].map((index) => (
					<Skeleton className="h-[66px] rounded-xl" key={index} />
				))}
				<Skeleton className="h-13 rounded-full" />
			</div>
		</AuthLayout>
	);
}
