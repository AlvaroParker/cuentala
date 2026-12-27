"use client";

import { Landmark, Check, UserCog } from "lucide-react";
import { LeaveNotice, leaveDescription } from "@/components/households/leave-notice";
import { Avatar } from "@/components/ui/avatar";
import { ChoiceField } from "@/components/ui/choice-field";
import { RowList } from "@/components/ui/list-row";
import { Notice } from "@/components/ui/notice";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ParticipantBankAccountDialog } from "@/components/settings/participant-bank-account-dialog";
import { deleteUser, updateUserRole } from "@/lib/api/users";
import { HOUSEHOLD_ROLE_LABELS, ownHouseholdRole, type HouseholdRole } from "@/lib/const/roles";
import { formatCount } from "@/lib/util/format";
import type { ManagedUser } from "@/lib/types/user";
import type { ParticipantBankAccount } from "@/lib/types/bank-account";

interface UserManagementProps {
	currentUserId: string;
	debts: string | null;
	onlyHome: boolean;
	householdName: string;
	initialUsers: ManagedUser[];
}

const roleOrder: Record<HouseholdRole, number> = { admin: 0, member: 1 };

function sortUsers(users: ManagedUser[]): ManagedUser[] {
	return [...users].sort(
		(first, second) =>
			roleOrder[first.role] - roleOrder[second.role] ||
			first.displayName.localeCompare(second.displayName, "es-CL"),
	);
}

export function UserManagement({
	currentUserId,
	debts,
	onlyHome,
	householdName,
	initialUsers,
}: UserManagementProps) {
	const router = useRouter();
	const [users, setUsers] = useState(initialUsers);
	const [removingUser, setRemovingUser] = useState<ManagedUser | null>(null);
	const [roleUser, setRoleUser] = useState<ManagedUser | null>(null);
	const [bankUser, setBankUser] = useState<ManagedUser | null>(null);
	const [dialogError, setDialogError] = useState("");
	const [notice, setNotice] = useState("");
	const [pending, startTransition] = useTransition();
	const feedback = useRef<HTMLParagraphElement>(null);
	function closeDialogs() {
		if (pending) return;
		setRemovingUser(null);
		setRoleUser(null);
		setDialogError("");
	}

	function confirmRemoval() {
		if (!removingUser) return;
		const target = removingUser;
		const leaving = target.id === currentUserId;
		setDialogError("");
		setNotice("");
		startTransition(async () => {
			const result = await deleteUser(target.id);
			if (result.err) {
				setDialogError(result.val.message);
				return;
			}
			setRemovingUser(null);
			if (leaving) {
				router.replace("/households");
				router.refresh();
				return;
			}
			setUsers((current) => current.filter((user) => user.id !== target.id));
			setNotice(`${target.displayName} ya no tiene acceso a esta casa.`);
		});
	}

	function submitRole(formData: FormData) {
		if (!roleUser) return;
		const target = roleUser;
		const role: HouseholdRole = formData.get("role") === "admin" ? "admin" : "member";
		setDialogError("");
		setNotice("");
		startTransition(async () => {
			const result = await updateUserRole(target.id, role);
			if (result.err) {
				setDialogError(result.val.message);
				return;
			}
			setRoleUser(null);
			if (target.id === currentUserId && role !== "admin") {
				router.replace("/settings");
				router.refresh();
				return;
			}
			setUsers((current) =>
				sortUsers(current.map((user) => (user.id === target.id ? { ...user, role } : user))),
			);
			setNotice(`${target.displayName} ahora es ${HOUSEHOLD_ROLE_LABELS[role].toLowerCase()}.`);
		});
	}

	function saveBankAccount(bankAccount: ParticipantBankAccount) {
		if (!bankUser) return;
		setUsers((current) =>
			current.map((user) => (user.id === bankUser.id ? { ...user, bankAccount } : user)),
		);
		setNotice(`Datos bancarios de ${bankUser.displayName} actualizados.`);
		setBankUser(null);
	}

	function removeBankAccount() {
		if (!bankUser) return;
		setUsers((current) =>
			current.map((user) => (user.id === bankUser.id ? { ...user, bankAccount: null } : user)),
		);
		setNotice(`Datos bancarios de ${bankUser.displayName} eliminados.`);
		setBankUser(null);
	}

	const dialogErrorMessage = dialogError ? (
		<Notice tone="danger" role="alert">
			{dialogError}
		</Notice>
	) : null;
	const removingSelf = removingUser?.id === currentUserId;

	return (
		<div className="min-w-0">
			<p ref={feedback} role="status" tabIndex={-1} className="text-positive mb-3 empty:sr-only">
				{notice}
			</p>
			<RowList
				aria-label={`${formatCount(users.length, "persona", "personas")}, ${users.filter((user) => user.role === "admin").length} con administración`}
			>
				{users.map((user) => {
					const isCurrent = user.id === currentUserId;
					return (
						<li key={user.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 py-4">
							<div className="flex min-w-0 flex-1 basis-[282px] items-center gap-3.5">
								<Avatar size={48} participantId={user.participantId} name={user.displayName} />
								<div className="min-w-0 leading-[1.4]">
									<h2 className="text-[1.0625rem] font-bold">
										{user.displayName}
										{isCurrent ? " (tú)" : ""}
									</h2>
									<p className="text-ink-muted text-sm">
										{isCurrent ? ownHouseholdRole(user.role) : HOUSEHOLD_ROLE_LABELS[user.role]} · @
										{user.username} · {user.email ?? "Correo pendiente"} ·{" "}
										<span>
											{user.bankAccount
												? `${user.bankAccount.bankName} · ${user.bankAccount.accountType}`
												: "Sin datos bancarios"}
										</span>
									</p>
								</div>
							</div>
							<div className="flex flex-wrap items-center gap-x-[18px]">
								<Button
									aria-label={`Administrar datos bancarios de ${user.displayName}`}
									disabled={pending}
									onClick={() => {
										setNotice("");
										setBankUser(user);
									}}
									variant="text"
								>
									<Landmark aria-hidden size={17} />
									Datos bancarios
								</Button>
								<Button
									aria-label={`Cambiar rol de ${user.displayName}`}
									disabled={pending}
									onClick={() => {
										setNotice("");
										setDialogError("");
										setRoleUser(user);
									}}
									variant="text"
								>
									<UserCog aria-hidden size={17} />
									Cambiar rol
								</Button>
								<Button
									aria-label={
										isCurrent ? "Salir de esta casa" : `Quitar a ${user.displayName} de la casa`
									}
									disabled={pending}
									onClick={() => {
										setDialogError("");
										setRemovingUser(user);
									}}
									className="text-danger-strong"
									variant="text"
								>
									{isCurrent ? "Salir de esta casa" : "Quitar"}
								</Button>
							</div>
						</li>
					);
				})}
			</RowList>
			<Dialog
				size="lg"
				fallbackFocus={feedback}
				actions={
					<>
						<Button
							loading={pending}
							loadingLabel={removingSelf ? "Saliendo…" : "Quitando acceso…"}
							onClick={confirmRemoval}
							variant="danger"
						>
							{removingSelf ? "Salir de la casa" : "Quitar acceso"}
						</Button>
						<Button disabled={pending} onClick={closeDialogs} variant="secondary">
							Cancelar
						</Button>
					</>
				}
				description={
					removingUser
						? removingSelf
							? leaveDescription
							: `@${removingUser.username} dejará de tener acceso a ${householdName} y no aparecerá en nuevos gastos. Su actividad histórica se conservará y sus otras casas no cambian.`
						: undefined
				}
				onClose={closeDialogs}
				open={Boolean(removingUser)}
				title={removingSelf ? "Salir de la casa" : "Quitar de la casa"}
			>
				<div className="grid gap-5">
					{removingSelf ? (
						<LeaveNotice debts={debts} current alone={users.length === 1} onlyHome={onlyHome} />
					) : (
						<>
							<p className="text-sm">
								Podrá seguir pagando lo que le quede pendiente. Para repartir las últimas cuentas,
								indica su último día en{" "}
								<Link
									className="text-accent-strong decoration-line-strong hover:decoration-accent font-semibold underline underline-offset-4"
									href="/departures"
								>
									Salidas de la casa
								</Link>
								.
							</p>
							<Notice tone="pending">
								Los acuerdos entre varias personas que todavía no se aplican quedarán sin efecto. No
								transfieran más dinero por ellos.
							</Notice>
						</>
					)}
					{dialogErrorMessage}
				</div>
			</Dialog>

			<Dialog
				description={
					roleUser
						? "Quienes administran gestionan personas, invitaciones, roles, categorías y los datos de la casa. Ambos roles registran y pagan gastos."
						: undefined
				}
				onClose={closeDialogs}
				size="lg"
				open={Boolean(roleUser)}
				actions={
					<>
						<Button type="submit" form="role-form" loading={pending} loadingLabel="Guardando rol…">
							<Check aria-hidden size={18} />
							Guardar rol
						</Button>
						<Button variant="secondary" disabled={pending} onClick={closeDialogs}>
							Cancelar
						</Button>
					</>
				}
				title={roleUser ? `Rol de ${roleUser.displayName}` : "Cambiar rol"}
			>
				{roleUser ? (
					<form id="role-form" action={submitRole} className="grid gap-5">
						<fieldset className="grid gap-2">
							<legend className="sr-only">Rol en la casa</legend>
							{(["admin", "member"] as const).map((role) => (
								<ChoiceField
									key={role}
									id={"role-" + role}
									type="radio"
									name="role"
									label={HOUSEHOLD_ROLE_LABELS[role]}
									value={role}
									defaultChecked={roleUser.role === role}
								/>
							))}
						</fieldset>
						{dialogErrorMessage}
					</form>
				) : null}
			</Dialog>

			{bankUser ? (
				<ParticipantBankAccountDialog
					onClose={() => setBankUser(null)}
					onRemoved={removeBankAccount}
					onSaved={saveBankAccount}
					user={bankUser}
				/>
			) : null}
		</div>
	);
}
