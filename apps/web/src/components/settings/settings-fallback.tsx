import "./settings-fallback.css";

export function SettingsFallback() {
	return (
		<noscript>
			<p className="text-ink-muted mx-auto max-w-[1184px] px-5 pt-4 text-sm">
				Para hacer cambios en Ajustes, activa JavaScript.
			</p>
		</noscript>
	);
}
