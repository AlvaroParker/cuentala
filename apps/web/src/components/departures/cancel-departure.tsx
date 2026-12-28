"use client";

import { Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorMessage } from "@/components/departures/parts";
import { useRequest } from "@/components/departures/use-request";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cancelDeparture } from "@/lib/api/departures";

export function CancelDeparture({
	id,
	own,
	version,
}: {
	id: string;
	own: boolean;
	version: number;
}) {
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const { clear, error, pending, run } = useRequest();
	return (
		<>
			<Button
				onClick={() => {
					clear();
					setOpen(true);
				}}
				variant="text"
			>
				<Undo2 aria-hidden size={17} />
				{own ? "Al final me quedo" : "Al final se queda"}
			</Button>
			<Dialog
				description="Las propuestas sin acordar dejan de contar. Lo que ya se acordó o se guardó en un estado final no cambia."
				onClose={() => {
					if (!pending) setOpen(false);
				}}
				open={open}
				title="Descartar esta salida"
				actions={
					<>
						<Button
							loading={pending}
							loadingLabel="Descartando…"
							onClick={() =>
								run(
									() => cancelDeparture(id, version),
									() => router.push("/departures"),
								)
							}
							variant="danger"
						>
							Descartar salida
						</Button>
						<Button disabled={pending} onClick={() => setOpen(false)} variant="secondary">
							Volver
						</Button>
					</>
				}
			>
				{error ? <ErrorMessage>{error.message}</ErrorMessage> : null}
			</Dialog>
		</>
	);
}
