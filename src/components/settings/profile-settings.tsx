"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { SectionHeading } from "@/components/layout/page";
import { focusLinkedSection } from "@/components/settings/focus-linked-section";
import { useHydrated } from "@/components/ui/use-hydrated";
import { useInvalidFieldFocus } from "@/components/ui/use-invalid-field-focus";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { updateProfile } from "@/lib/api/users";

interface ProfileSettingsProps {
	displayName: string;
	username: string;
}

/** The account's own profile. It is the same in every household the person belongs to. */
export function ProfileSettings({ displayName, username }: ProfileSettingsProps) {
	const router = useRouter();
	const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
	const [notice, setNotice] = useState("");
	const [pending, startTransition] = useTransition();

	const hydrated = useHydrated();
	const formRef = useInvalidFieldFocus(pending, errors);
	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		setErrors({});
		setNotice("");
		startTransition(async () => {
			const result = await updateProfile({
				displayName: String(data.get("displayName") ?? ""),
				username: String(data.get("username") ?? ""),
			});
			if (result.err) {
				setErrors(result.val.errors ?? { form: [result.val.message] });
				return;
			}
			setNotice("Tus datos fueron actualizados.");
			router.refresh();
		});
	}

	return (
		<section
			aria-labelledby="profile-settings-title"
			id="datos"
			ref={focusLinkedSection}
			tabIndex={-1}
			className="min-w-0 scroll-mt-4"
		>
			<SectionHeading id="profile-settings-title">Tus datos</SectionHeading>
			<p className="text-ink-muted mt-1">Se ven en todas tus casas. Solo tú puedes cambiarlos.</p>
			<form className="mt-3.5 grid gap-3.5" ref={formRef} noValidate onSubmit={submit}>
				<div className="grid grid-cols-[repeat(auto-fit,minmax(min(9.5rem,100%),1fr))] gap-3">
					<Field
						autoComplete="name"
						defaultValue={displayName}
						disabled={!hydrated || pending}
						error={errors.displayName?.[0]}
						id="profile-displayName"
						label="Nombre visible"
						name="displayName"
						required
					/>
					<Field
						autoCapitalize="none"
						autoComplete="username"
						defaultValue={username}
						disabled={!hydrated || pending}
						error={errors.username?.[0]}
						id="profile-username"
						label="Usuario"
						name="username"
						required
					/>
				</div>
				<div className="flex flex-wrap items-center gap-x-4">
					<Button
						size="sm"
						type="submit"
						disabled={!hydrated}
						loading={pending}
						loadingLabel="Guardando…"
					>
						<Check aria-hidden size={18} />
						Guardar datos
					</Button>
					{notice ? (
						<p className="text-positive-strong text-sm" role="status">
							{notice}
						</p>
					) : errors.form ? (
						<p className="text-danger text-sm" role="alert">
							{errors.form[0]}
						</p>
					) : null}
				</div>
			</form>
		</section>
	);
}
