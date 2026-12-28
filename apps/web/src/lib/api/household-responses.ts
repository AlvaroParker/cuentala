import "server-only";

import { NextResponse } from "next/server";
import { getSecureCookieOverride } from "@/lib/auth/cookies";
import { HOUSEHOLD_COOKIE, householdCookieOptions } from "@/lib/auth/household";
import type { AccountConflict } from "@/lib/db/users";
import { getPublicPages } from "@/lib/util/public-pages";

/** Remembers the browser's working household. Access is still checked on every request. */
export function rememberHousehold<T>(response: NextResponse<T>, householdId: string) {
	const secure =
		getSecureCookieOverride({
			nextjsEnv: process.env.NEXTJS_ENV,
			nodeEnv: process.env.NODE_ENV,
		}) !== false;
	response.cookies.set(HOUSEHOLD_COOKIE, householdId, householdCookieOptions(secure));
	return response;
}

/**
 * Creating an account needs the terms and the privacy policy in force to be accepted, if this
 * installation publishes any. Returns the version to record, or the refusal.
 */
export function acceptedTermsVersion(
	accepted: string | undefined,
): { response: Response } | { version: string | undefined } {
	const version = getPublicPages()?.legalVersion ?? undefined;
	if (accepted === version || !version) return { version };
	const message = accepted
		? "Los términos o la política de privacidad cambiaron. Recarga la página y revísalos."
		: "Acepta los términos y la política de privacidad para crear tu cuenta.";
	return {
		response: NextResponse.json(
			{ code: "TERMS_REQUIRED", errors: { acceptedTerms: [message] }, message },
			{ status: 400 },
		),
	};
}

export function accountConflictResponse(conflict: AccountConflict) {
	return conflict === "username_taken"
		? NextResponse.json(
				{
					errors: { username: ["Ese nombre de usuario ya está ocupado."] },
					message: "Ese nombre de usuario ya está ocupado.",
				},
				{ status: 409 },
			)
		: NextResponse.json(
				{
					errors: { email: ["Ese correo ya está ocupado."] },
					message: "Ese correo ya está ocupado.",
				},
				{ status: 409 },
			);
}

export function lastAdminResponse() {
	return NextResponse.json(
		{
			code: "LAST_ADMIN",
			message:
				"La casa necesita al menos una persona administradora. Asigna ese rol a alguien más antes de continuar.",
		},
		{ status: 409 },
	);
}

export function memberNotFoundResponse() {
	return NextResponse.json(
		{ message: "No encontramos a esa persona en la casa." },
		{ status: 404 },
	);
}
