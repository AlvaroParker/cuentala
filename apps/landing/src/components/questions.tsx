import type { ReactNode } from "react";
import { links } from "@/config";
import { SectionTitle } from "./section-title";

const questions: { answer: ReactNode; question: string }[] = [
	{
		question: "¿Todos pagan lo mismo?",
		answer:
			"No necesariamente. Pueden dividir en partes iguales, por producto o con montos distintos.",
	},
	{
		question: "¿Cuentala mueve plata?",
		answer: "No. Transfieres desde tu banco y registras el pago en Cuentala.",
	},
	{
		question: "¿Cómo me sumo a una casa?",
		answer: `${links.register ? "" : "Por ahora se entra solo con invitación. "}Abre el enlace que te envió quien administra la casa.`,
	},
	{
		question: "¿Quién ve mis datos?",
		answer: (
			<>
				Las personas de tu casa y, si conectas uno, tu asistente de IA. En la{" "}
				<a className="text-ink underline underline-offset-2" href={links.privacy}>
					política de privacidad
				</a>{" "}
				contamos también qué servicios usamos, qué guardamos y cómo borrarlo.
			</>
		),
	},
];

export function Questions() {
	return (
		<section
			aria-labelledby="preguntas-titulo"
			className="gutters grid gap-7 py-[60px] md:py-[104px] lg:grid-cols-[1fr_1.25fr] lg:gap-[72px]"
			id="preguntas"
		>
			<SectionTitle className="text-[clamp(2.125rem,3.6vw,2.875rem)]" id="preguntas-titulo">
				Antes de empezar
			</SectionTitle>
			<dl>
				{questions.map(({ question, answer }) => (
					<div className="border-line-strong border-t py-[22px]" key={question}>
						<dt className="text-xl leading-[1.3] font-bold">{question}</dt>
						<dd className="text-ink-muted mt-1.5 max-w-[60ch] text-[1.0625rem] leading-normal">
							{answer}
						</dd>
					</div>
				))}
			</dl>
		</section>
	);
}
