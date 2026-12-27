import { santiagoDate } from "@/lib/util/calendar";

const months = [
	"ene",
	"feb",
	"mar",
	"abr",
	"may",
	"jun",
	"jul",
	"ago",
	"sept",
	"oct",
	"nov",
	"dic",
];

/** Calendar dates are already local. Avoid moving them to the previous day in Chile. */
export function shortDate(date: string, today = santiagoDate()) {
	const [year, month, day] = date.split("-");
	return `${Number(day)} ${months[Number(month) - 1]}${today.startsWith(year) ? "" : " " + year}`;
}
