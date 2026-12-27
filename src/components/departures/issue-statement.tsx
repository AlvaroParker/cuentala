"use client";

import { FileCheck2 } from "lucide-react";
import { ErrorMessage } from "@/components/departures/parts";
import { useRequest } from "@/components/departures/use-request";
import { Button } from "@/components/ui/button";
import { type DepartureScope, issueStatement } from "@/lib/api/departures";

export function IssueStatement({
	issued,
	reviewToken,
	scope,
}: {
	issued: boolean;
	reviewToken: string;
	scope: DepartureScope;
}) {
	const { error, pending, run } = useRequest();
	return (
		<div className="mt-3 grid gap-3">
			<Button
				variant="secondary"
				loading={pending}
				loadingLabel="Guardando…"
				onClick={() => run(() => issueStatement(scope, reviewToken))}
				className="w-full"
			>
				<FileCheck2 aria-hidden size={18} />
				{issued ? "Guardar otro estado final" : "Guardar estado final"}
			</Button>
			{error ? <ErrorMessage>{error.message}</ErrorMessage> : null}
		</div>
	);
}
