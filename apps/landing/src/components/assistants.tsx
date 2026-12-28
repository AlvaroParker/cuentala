"use client";

import { ArrowUpRight, Check, Copy } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import { type ReactNode, useEffect, useState } from "react";
import ampolleta from "@cuentala/brand/assets/ampolleta.webp";
import { Button } from "@cuentala/ui/button";
import { Dialog } from "@cuentala/ui/dialog";
import { SectionTitle } from "./section-title";

const chats: readonly { label: string; message: string; reply: ReactNode }[] = [
	{
		label: "Saldos",
		message: "¿A quién le debo plata este mes?",
		reply: (
			<>
				Le debes <strong>$18.400 a Nico</strong> por la luz. Y Vale te debe <strong>$8.500</strong>{" "}
				por internet.
			</>
		),
	},
	{
		label: "Reparto",
		message: "Pagué $36.000 por una repisa. ¿Cuánto nos toca entre tres?",
		reply: (
			<>
				Son <strong>$12.000 por persona</strong>. Nico y Vale te devuelven $12.000 cada uno.
			</>
		),
	},
	{
		label: "Borrador",
		message: "Deja los $27.000 del gas en borrador. Mañana agrego la boleta.",
		reply: (
			<>
				Guardé el gas como <strong>borrador</strong>. Los saldos siguen iguales hasta que lo
				publiques.
			</>
		),
	},
];

const assistants = [
	{
		name: "ChatGPT",
		note: "Según tu plan y los permisos del espacio de trabajo.",
		href: "https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt",
	},
	{
		name: "Claude",
		note: "Acepta conectores personalizados.",
		href: "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp",
	},
	{
		name: "Gemini",
		note: "Con restricciones de país e idioma.",
		href: "https://support.google.com/gemini/answer/17209137",
	},
];

function CopyMessage({ message }: { message: string }) {
	const [result, setResult] = useState<"copied" | "failed" | null>(null);
	useEffect(() => {
		if (!result) return;
		const timer = setTimeout(() => setResult(null), 2500);
		return () => clearTimeout(timer);
	}, [result]);
	const Icon = result === "copied" ? Check : Copy;
	return (
		<Button
			className="shrink-0 text-sm"
			variant="text"
			onClick={async () => {
				try {
					await navigator.clipboard.writeText(message);
					setResult("copied");
				} catch {
					setResult("failed");
				}
			}}
		>
			<Icon aria-hidden size={18} />
			{/* Every label takes the same space, so the button stays put when the text changes. */}
			<span className="grid text-left whitespace-nowrap *:col-start-1 *:row-start-1">
				{["Copiar mensaje", "No se pudo copiar"].map((text) => (
					<span aria-hidden className="invisible" key={text}>
						{text}
					</span>
				))}
				<span aria-live="polite">
					{result === "copied"
						? "Copiado"
						: result === "failed"
							? "No se pudo copiar"
							: "Copiar mensaje"}
				</span>
			</span>
		</Button>
	);
}

export function Assistants() {
	const [selected, setSelected] = useState(0);
	const [open, setOpen] = useState(false);
	const chat = chats[selected];
	return (
		<section
			aria-labelledby="asistentes-titulo"
			className="bg-blush gutters grid items-center gap-9 py-[60px] md:py-[104px] lg:grid-cols-2 lg:gap-[72px]"
			id="asistentes"
		>
			<div>
				<SectionTitle id="asistentes-titulo">
					Tus cuentas, <span className="text-danger">en el chat que ya usas.</span>
				</SectionTitle>
				<p className="mt-5 max-w-[32em] text-lg leading-normal md:text-xl">
					Si quieres, conecta ChatGPT y pídele que revise tus saldos, reparta un gasto o guarde un
					borrador. Es opcional: en la app puedes hacer lo mismo.
				</p>
				<Button
					aria-haspopup="dialog"
					arrow
					className="mt-4 text-base"
					variant="text"
					onClick={() => setOpen(true)}
				>
					¿Qué asistentes puedo usar?
				</Button>
			</div>
			<div className="min-w-0">
				<div
					aria-label="Elige una conversación de ejemplo"
					className="border-control/45 flex gap-7 border-b"
					role="group"
				>
					{chats.map(({ label }, i) => (
						<button
							aria-pressed={selected === i}
							className="aria-pressed:border-ink hover:border-control -mb-px min-h-[46px] border-b-3 border-transparent font-bold"
							key={label}
							onClick={() => setSelected(i)}
							type="button"
						>
							{label}
						</button>
					))}
				</div>
				<div
					aria-live="polite"
					className="mt-5 min-h-[266px] text-[1.0625rem] md:min-h-[236px] md:text-lg"
				>
					<AnimatePresence initial={false} mode="wait">
						<m.div
							key={chat.label}
							className="flex flex-col gap-[18px]"
							exit={{ opacity: 0, transition: { duration: 0.1 } }}
						>
							<m.p
								className="bg-ink text-surface max-w-[86%] self-end rounded-[22px] rounded-br-[5px] px-[21px] py-[15px] leading-[1.4]"
								initial={{ opacity: 0, y: 10 }}
								animate={{ opacity: 1, y: 0 }}
							>
								{chat.message}
							</m.p>
							<m.div
								className="flex items-end gap-3"
								initial={{ opacity: 0, y: 10 }}
								animate={{ opacity: 1, y: 0 }}
								transition={{ delay: 0.18 }}
							>
								<Image
									alt=""
									className="size-14 shrink-0 rounded-full md:size-[84px]"
									src={ampolleta}
									width={84}
									height={84}
								/>
								<p className="bg-paper rounded-[22px] rounded-bl-[5px] px-[21px] py-4 leading-[1.45]">
									{chat.reply}
								</p>
							</m.div>
						</m.div>
					</AnimatePresence>
				</div>
				<div className="flex items-center justify-between gap-3 text-sm">
					<span>Conversación de ejemplo</span>
					<CopyMessage key={selected} message={chat.message} />
				</div>
			</div>
			<Dialog
				description="Busca en tu asistente la opción de agregar un conector MCP. Así puede usar Cuentala, con los permisos que le des."
				open={open}
				title="Asistentes de IA"
				onClose={() => setOpen(false)}
			>
				<ul>
					{assistants.map(({ name, note, href }) => (
						<li className="border-line border-t py-2.5" key={name}>
							<a
								className="inline-flex min-h-11 items-center gap-[7px] text-[1.0625rem] font-bold hover:underline"
								href={href}
								rel="noopener noreferrer"
								target="_blank"
							>
								{name}
								<ArrowUpRight aria-hidden size={17} />
								<span className="sr-only">(se abre en otra pestaña)</span>
							</a>
							<p className="text-ink-muted -mt-1.5 text-[.9375rem]">{note}</p>
						</li>
					))}
				</ul>
			</Dialog>
		</section>
	);
}
