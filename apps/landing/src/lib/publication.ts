/** Who answers for the service, and since when its published texts are in force. */
export interface Publication {
	/** Where whoever runs the service lives. The full address stays private. */
	comuna: string;
	email: string;
	name: string;
	/** YYYY-MM-DD. The app asks new accounts to accept this same version. */
	version: string;
}

const FIELDS = {
	comuna: "NEXT_PUBLIC_PUBLISHER_COMUNA",
	email: "NEXT_PUBLIC_SUPPORT_EMAIL",
	name: "NEXT_PUBLIC_PUBLISHER_NAME",
	version: "NEXT_PUBLIC_LEGAL_VERSION",
} as const;

function isDate(value: string) {
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** All or nothing: a policy that names nobody, or has no date, must not pass for a published one. */
export function readPublication(
	values: Partial<Record<keyof Publication, string>>,
): Publication | null {
	const keys = Object.keys(FIELDS) as (keyof Publication)[];
	const missing = keys.filter((key) => !values[key]?.trim());
	if (missing.length === keys.length) return null;
	if (missing.length)
		throw new Error(`Complete ${missing.map((key) => FIELDS[key]).join(", ")} or leave all empty.`);
	const [comuna, email, name, version] = keys.map((key) => values[key]!.trim());
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
		throw new Error(`${FIELDS.email} is not an address.`);
	if (!isDate(version)) throw new Error(`${FIELDS.version} must be a date such as 2026-01-31.`);
	return { comuna, email, name, version };
}

export function formatVersion(version: string) {
	return new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeZone: "UTC" }).format(
		new Date(`${version}T00:00:00Z`),
	);
}
