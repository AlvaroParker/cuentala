"use client";

import { useEffect } from "react";

const sections = new Map([
	["datos", "account#datos"],
	["profile-settings-title", "account#datos"],
	["correo", "account#correo"],
	["email-settings-title", "account#correo"],
	["contrasena", "account#contrasena"],
	["password-settings-title", "account#contrasena"],
	["sesiones", "account#sesiones"],
	["session-settings-title", "account#sesiones"],
	["connected-apps-title", "data#connected-apps-title"],
	["exportar", "data#exportar"],
	["export-title", "data#exportar"],
]);

// Fragments never reach the server. Hide only the targeted hub before hydration,
// and leave a regular link to the new section when scripting is disabled.
export function LegacySettingsLinks() {
	useEffect(() => {
		function forward() {
			const target = sections.get(location.hash.slice(1));
			if (!target) return;
			const url = new URL("/settings/" + target, location.origin);
			url.search = location.search;
			location.replace(url);
		}
		forward();
		window.addEventListener("hashchange", forward);
		return () => window.removeEventListener("hashchange", forward);
	}, []);
	return (
		<div className="hidden has-[:target]:block [@media(scripting:enabled)]:has-[:target]:invisible [@media(scripting:enabled)]:has-[:target]:[&+div]:hidden">
			{Array.from(sections, ([id, target]) => (
				<a
					key={id}
					id={id}
					className="hidden p-5 underline target:block"
					href={"/settings/" + target}
				>
					Ir a la sección de Ajustes
				</a>
			))}
		</div>
	);
}
