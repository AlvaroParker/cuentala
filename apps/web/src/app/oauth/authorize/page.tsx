import { ButtonLink } from "@cuentala/ui/button";
import { redirect } from "next/navigation";
import { SessionUnavailable } from "@/components/auth/auth-card";
import { ConsentForm, ConsentPanel } from "@/components/oauth/consent-form";
import { getPageContext } from "@/lib/auth/page";
import { findOAuthClient } from "@/lib/db/oauth";
import { DEFAULT_OAUTH_SCOPE, PKCE_S256_CHALLENGE } from "@/lib/oauth/constants";
import { getOAuthOrigin } from "@/lib/oauth/metadata";
import { canRequestScopes, draftScopeError, parseOAuthScopes } from "@/lib/oauth/validation";
import { getPublicPages } from "@/lib/util/public-pages";

interface AuthorizePageProps {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function one(value: string | string[] | undefined): string {
	return typeof value === "string" ? value : "";
}

export default async function AuthorizePage({ searchParams }: AuthorizePageProps) {
	const raw = await searchParams;
	const fields = {
		client_id: one(raw.client_id),
		code_challenge: one(raw.code_challenge),
		code_challenge_method: one(raw.code_challenge_method),
		redirect_uri: one(raw.redirect_uri),
		resource: one(raw.resource),
		response_type: one(raw.response_type),
		scope: one(raw.scope) || DEFAULT_OAUTH_SCOPE,
		state: one(raw.state),
	};
	const currentUrl = `/oauth/authorize?${new URLSearchParams(fields).toString()}`;
	const context = await getPageContext();
	if (context.kind === "anonymous") {
		redirect(`/login?callbackUrl=${encodeURIComponent(currentUrl)}`);
	}
	if (context.kind === "no_household") {
		return (
			<ConsentPanel title="Primero necesitas una casa">
				<p className="text-ink-muted mt-2">
					Para conectar una aplicación, crea una casa o acepta una invitación. Si la creas ahora,
					después volverás a esta solicitud.
				</p>
				<ButtonLink
					className="mt-5 w-full"
					href={`/households?${new URLSearchParams({ next: currentUrl })}`}
					arrow
				>
					Ir a tus casas
				</ButtonLink>
			</ConsentPanel>
		);
	}
	const households = context.memberships.map(({ householdId, householdName }) => ({
		id: householdId,
		name: householdName,
	}));
	const selectedHouseholdId = context.kind === "household" ? context.membership.householdId : null;
	const client = await findOAuthClient(fields.client_id);
	if (client.err) return <SessionUnavailable />;
	const scopes = parseOAuthScopes(fields.scope);
	let origin: string;
	try {
		origin = getOAuthOrigin();
	} catch {
		return (
			<ConsentPanel title="No pudimos iniciar la conexión">
				<p className="text-ink-muted mt-2">Vuelve a la aplicación e inténtalo nuevamente.</p>
			</ConsentPanel>
		);
	}
	const valid =
		client.val &&
		!client.val.revokedAt &&
		client.val.redirectUris.includes(fields.redirect_uri) &&
		client.val.grantTypes.includes("authorization_code") &&
		fields.response_type === "code" &&
		fields.state.length > 0 &&
		fields.resource === origin &&
		fields.code_challenge_method === "S256" &&
		PKCE_S256_CHALLENGE.test(fields.code_challenge) &&
		scopes &&
		(!scopes.includes("offline_access") || client.val.grantTypes.includes("refresh_token"));
	if (!valid || !scopes || !client.val) {
		return (
			<ConsentPanel title="Esta solicitud no es válida o ya venció">
				<p className="text-ink-muted mt-2">
					Vuelve a la aplicación e inicia la conexión nuevamente.
				</p>
			</ConsentPanel>
		);
	}
	if (!canRequestScopes(client.val, scopes)) {
		return (
			<ConsentPanel title="No se otorgaron permisos">
				<p className="text-ink-muted mt-2">
					{draftScopeError(scopes)
						? "Para editar borradores, la aplicación también debe pedir permiso para leerlos, incluidos los privados. Vuelve a la aplicación para corregir la solicitud."
						: "La aplicación solicitó permisos que no figuran en su registro. Para pedirlos, debe registrarse de nuevo."}
				</p>
			</ConsentPanel>
		);
	}
	return (
		<ConsentForm
			clientName={client.val.name}
			fields={{ ...fields, account_id: context.account.id }}
			households={households}
			privacyUrl={getPublicPages()?.privacy ?? null}
			scopes={scopes}
			selectedHouseholdId={selectedHouseholdId}
		/>
	);
}
