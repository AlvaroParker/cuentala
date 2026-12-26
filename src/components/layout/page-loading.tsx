import { Skeleton } from "@/components/ui/skeleton";

export function PageLoading({
	label = "Cargando",
	rowsOnly = false,
}: {
	label?: string;
	rowsOnly?: boolean;
}) {
	return (
		<main
			aria-busy="true"
			aria-label={label}
			className="mx-auto w-[calc(100%-40px)] max-w-[1184px] pt-[22px] pb-8 max-[340px]:w-[calc(100%-28px)] md:w-[calc(100%-48px)] md:pt-10 md:pb-16 lg:w-[calc(100%-64px)]"
		>
			<Skeleton className="mb-8 h-11 w-60" />
			<div className="grid gap-8 md:grid-cols-2 md:gap-9 lg:gap-14">
				{rowsOnly ? <LoadingRows /> : <Skeleton className="h-[280px] rounded-[20px]" />}
				<LoadingRows />
			</div>
		</main>
	);
}

function LoadingRows() {
	return (
		<div>
			{[0, 1, 2, 3].map((index) => (
				<div key={index} className="border-line flex items-center gap-3 border-t py-[13px]">
					<Skeleton className="size-11 rounded-full" />
					<div className="grid flex-1 gap-2">
						<Skeleton className="h-[15px] w-[55%]" />
						<Skeleton className="h-3 w-[35%]" />
					</div>
					<Skeleton className="h-4 w-[74px]" />
				</div>
			))}
		</div>
	);
}
