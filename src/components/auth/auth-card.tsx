import type { ReactNode } from "react";
import { AuthLayout, type AuthArtwork } from "@/components/auth/auth-layout";
import { buttonClassName } from "@/components/ui/button";

function focusHeading(heading: HTMLHeadingElement | null) {
	heading?.focus();
}

interface AuthCardProps {
	children: ReactNode;
	focusTitle?: boolean;
	title: string;
	artwork?: AuthArtwork;
}

export function AuthCard({
	children,
	focusTitle = false,
	title,
	artwork = "llave",
}: AuthCardProps) {
	return (
		<AuthLayout artwork={artwork}>
			<h1
				className="font-display text-[2.0625rem] leading-[1.08] outline-none lg:text-[2.625rem]"
				ref={focusTitle ? focusHeading : undefined}
				tabIndex={focusTitle ? -1 : undefined}
			>
				{title}
			</h1>
			{children}
		</AuthLayout>
	);
}

export function AuthText({ children }: { children: ReactNode }) {
	return (
		<p className="text-ink-muted mt-2 mb-6 text-[.9375rem] leading-normal md:text-base">
			{children}
		</p>
	);
}

export function AuthFooter({ children }: { children: ReactNode }) {
	return <div className="border-line mt-[18px] border-t pt-3.5 text-center">{children}</div>;
}

export const authLinkClassName = buttonClassName({ variant: "text", className: "w-full" });
export const authPrimaryLinkClassName = buttonClassName({ className: "w-full" });

/** Reload this exact URL so sign-in and invitation links keep their destination. */
export function SessionUnavailable() {
	return (
		<AuthCard title="No pudimos comprobar tu sesión">
			<AuthText>Espera unos segundos y vuelve a intentarlo.</AuthText>
			<a className={authPrimaryLinkClassName} href="">
				Volver a intentar
			</a>
		</AuthCard>
	);
}
