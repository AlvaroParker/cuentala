const currencyFormatters = new Map<string, Intl.NumberFormat>();

export function formatMoney(amountMinor: number | bigint, currency = "CLP"): string {
	// Old expenses may hold a code that is not a currency, which Intl refuses to format.
	if (!/^[A-Z]{3}$/.test(currency)) return `${currency} ${amountMinor.toLocaleString("es-CL")}`;
	let formatter = currencyFormatters.get(currency);
	if (!formatter) {
		formatter = new Intl.NumberFormat("es-CL", {
			currency,
			maximumFractionDigits: 0,
			style: "currency",
		});
		currencyFormatters.set(currency, formatter);
	}
	return formatter.format(amountMinor);
}
