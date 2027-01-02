'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/shell/dialog';
import { initials } from '@/components/shell/format';
import { Icon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';
import type { TeamRole } from '@/domain/teams';
import { deleteJson, patchJson, postJson } from '@/lib/http-client';

export interface Member {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: TeamRole;
  readonly divisionId: string | null;
  readonly division: { readonly id: string; readonly name: string } | null;
}

export interface InvitationItem {
  readonly id: string;
  readonly email: string;
  readonly role: TeamRole;
  readonly divisionId: string | null;
  readonly division: { readonly id: string; readonly name: string } | null;
  readonly status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  readonly expiresAt: string;
  readonly createdAt: string;
}

export interface MemberDivisionOption {
  readonly id: string;
  readonly name: string;
}

interface Props {
  readonly teamName: string;
  readonly currentUserId: string;
  readonly role: TeamRole;
  readonly members: readonly Member[];
  readonly invitations: readonly InvitationItem[];
  readonly divisions: readonly MemberDivisionOption[];
}

const ROLE_LABELS: Record<TeamRole, string> = {
  ADMIN: 'Admin',
  MEMBER: 'Member',
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

export function ManageMembers({
  teamName,
  currentUserId,
  role,
  members,
  invitations,
  divisions,
}: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const admin = role === 'ADMIN';
  const adminCount = members.filter((member) => member.role === 'ADMIN').length;
  const lastAdmin = role === 'ADMIN' && adminCount <= 1;

  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [inviteWarning, setInviteWarning] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamRole>('MEMBER');
  const [inviteDivisionId, setInviteDivisionId] = useState('');
  const [inviteFieldErrors, setInviteFieldErrors] = useState<Record<string, string>>({});
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [invitePending, setInvitePending] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addPassword, setAddPassword] = useState('');
  const [addRole, setAddRole] = useState<TeamRole>('MEMBER');
  const [addDivisionId, setAddDivisionId] = useState('');
  const [addFieldErrors, setAddFieldErrors] = useState<Record<string, string>>({});
  const [addError, setAddError] = useState<string | null>(null);
  const [addPending, setAddPending] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<InvitationItem | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelPending, setCancelPending] = useState(false);

  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [leavePending, setLeavePending] = useState(false);

  function openInvite() {
    setEmail('');
    setInviteRole('MEMBER');
    setInviteDivisionId('');
    setInviteFieldErrors({});
    setInviteError(null);
    setInviteWarning(null);
    setInviteOpen(true);
  }

  function closeInvite() {
    if (invitePending) return;
    setInviteOpen(false);
  }

  function resetAdd() {
    setAddName('');
    setAddEmail('');
    setAddPassword('');
    setAddRole('MEMBER');
    setAddDivisionId('');
    setAddFieldErrors({});
    setAddError(null);
  }

  function openAdd() {
    resetAdd();
    setAddOpen(true);
  }

  function closeAdd() {
    if (addPending) return;
    resetAdd();
    setAddOpen(false);
  }

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (addPending) return;
    setAddPending(true);
    setAddFieldErrors({});
    setAddError(null);

    const result = await postJson<{ member: Member }>('/api/teams/members', {
      name: addName,
      email: addEmail,
      password: addPassword,
      role: addRole,
      divisionId: addDivisionId.length > 0 ? addDivisionId : null,
    });
    setAddPending(false);
    if (!result.ok) {
      if (result.error.fields && Object.keys(result.error.fields).length > 0) {
        setAddFieldErrors(result.error.fields);
      } else {
        setAddError(result.error.message ?? 'Failed to add member. Try again.');
      }
      return;
    }

    const name = result.data.member.name;
    resetAdd();
    setAddOpen(false);
    announce(`${name} added to the team.`);
    router.refresh();
  }

  async function sendInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invitePending) return;
    setInvitePending(true);
    setInviteFieldErrors({});
    setInviteError(null);

    const result = await postJson<{ invitation: InvitationItem; emailSent: boolean }>(
      '/api/teams/invitations',
      {
        email,
        role: inviteRole,
        divisionId: inviteDivisionId.length > 0 ? inviteDivisionId : null,
      },
    );
    setInvitePending(false);
    if (!result.ok) {
      if (result.error.fields && Object.keys(result.error.fields).length > 0) {
        setInviteFieldErrors(result.error.fields);
      } else {
        setInviteError(result.error.message ?? 'Failed to send invitation. Try again.');
      }
      return;
    }

    const target = result.data.invitation.email;
    setInviteOpen(false);
    if (result.data.emailSent) {
      setInviteWarning(null);
      announce(`Invitation sent to ${target}.`);
    } else {
      setInviteWarning(
        `Invitation for ${target} saved, but the email failed to send. Use Resend after the email configuration is fixed.`,
      );
      announce(`Invitation for ${target} saved, but the email failed to send.`);
    }
    router.refresh();
  }

  async function changeRole(member: Member, newRole: TeamRole) {
    if (busy) return;
    setBusy(`role:${member.userId}`);
    setActionError(null);
    const result = await patchJson<{ member: { userId: string; role: TeamRole } }>(
      `/api/teams/members/${member.userId}`,
      { role: newRole },
    );
    setBusy(null);
    if (!result.ok) {
      setActionError(result.error.message ?? 'Failed to change member role. Try again.');
      return;
    }
    announce(`Role of ${member.name} changed to ${ROLE_LABELS[newRole]}.`);
    router.refresh();
  }

  async function changeDivision(member: Member, newDivisionId: string) {
    if (busy) return;
    setBusy(`division:${member.userId}`);
    setActionError(null);
    const result = await patchJson<{ member: { userId: string; divisionId: string | null } }>(
      `/api/teams/members/${member.userId}`,
      { divisionId: newDivisionId.length > 0 ? newDivisionId : null },
    );
    setBusy(null);
    if (!result.ok) {
      setActionError(result.error.message ?? 'Failed to change member division. Try again.');
      return;
    }
    const divisionName =
      divisions.find((division) => division.id === newDivisionId)?.name ?? 'Unassigned';
    announce(`${member.name} moved to ${divisionName}.`);
    router.refresh();
  }

  function openDelete(member: Member) {
    setDeleteTarget(member);
    setDeleteError(null);
  }

  function closeDelete() {
    if (deletePending) return;
    setDeleteTarget(null);
  }

  async function removeMember() {
    const target = deleteTarget;
    if (!target || deletePending) return;
    setDeletePending(true);
    setDeleteError(null);
    const result = await deleteJson<{ members: Member[]; removedUserId: string }>(
      `/api/teams/members/${target.userId}`,
    );
    setDeletePending(false);
    if (!result.ok) {
      setDeleteError(result.error.message ?? 'Failed to delete member. Try again.');
      return;
    }
    setDeleteTarget(null);
    announce(`${target.name} removed from team.`);
    router.refresh();
  }

  function openCancel(invitation: InvitationItem) {
    setCancelTarget(invitation);
    setCancelError(null);
  }

  function closeCancel() {
    if (cancelPending) return;
    setCancelTarget(null);
  }

  async function revokeInvitation() {
    const target = cancelTarget;
    if (!target || cancelPending) return;
    setCancelPending(true);
    setCancelError(null);
    const result = await postJson<{ ok: boolean; id: string }>(
      `/api/teams/invitations/${target.id}/revoke`,
      {},
    );
    setCancelPending(false);
    if (!result.ok) {
      setCancelError(result.error.message ?? 'Failed to cancel invitation. Try again.');
      return;
    }
    setCancelTarget(null);
    announce(`Invitation for ${target.email} cancelled.`);
    router.refresh();
  }

  async function resend(invitation: InvitationItem) {
    if (busy) return;
    setBusy(`resend:${invitation.id}`);
    setActionError(null);
    setInviteWarning(null);
    const result = await postJson<{ invitation: InvitationItem; emailSent: boolean }>(
      `/api/teams/invitations/${invitation.id}/resend`,
      {},
    );
    setBusy(null);
    if (!result.ok) {
      setActionError(result.error.message ?? 'Failed to resend invitation. Try again.');
      return;
    }
    if (result.data.emailSent) {
      announce(`Invitation for ${result.data.invitation.email} resent.`);
    } else {
      setInviteWarning(
        `Invitation for ${result.data.invitation.email} updated, but the email failed to send. Try again later.`,
      );
      announce(`Invitation for ${result.data.invitation.email} updated, but the email failed to send.`);
    }
    router.refresh();
  }

  function openLeave() {
    if (lastAdmin) return;
    setLeaveError(null);
    setLeaveOpen(true);
  }

  function closeLeave() {
    if (leavePending) return;
    setLeaveOpen(false);
  }

  async function leaveTeam() {
    if (leavePending || lastAdmin) return;
    setLeavePending(true);
    setLeaveError(null);
    const result = await postJson<{ ok: boolean; nextTeamId: string | null }>(
      '/api/teams/leave',
      {},
    );
    setLeavePending(false);
    if (!result.ok) {
      setLeaveError(result.error.message ?? 'Failed to leave team. Try again.');
      return;
    }
    setLeaveOpen(false);
    announce(`You left team ${teamName}.`);
    router.push('/projects');
    router.refresh();
  }

  return (
    <>
      <header className="page-header">
        <div className="page-title">
          <p className="eyebrow">{teamName}</p>
          <h1>Team members</h1>
          <p className="page-sub">
            {members.length} {members.length === 1 ? 'member' : 'members'} · {adminCount} admin
            {adminCount === 1 ? '' : 's'}.{' '}
            {admin
              ? 'Invite new members or manage roles and team membership.'
              : 'Admins can create and archive projects; all members can manage tasks on the Board.'}
          </p>
        </div>
        {admin ? (
          <div className="page-actions">
            <button type="button" className="button button-primary" onClick={openAdd}>
              <Icon name="plus" size={16} />
              Add member
            </button>
            <button type="button" className="button" onClick={openInvite}>
              <Icon name="users" size={16} />
              Invite member
            </button>
          </div>
        ) : null}
      </header>

      {inviteWarning ? (
        <div className="form-alert error" role="alert">
          <Icon name="alert" size={16} />
          <span>{inviteWarning}</span>
        </div>
      ) : null}
      {actionError ? (
        <div className="form-alert error" role="alert">
          <Icon name="alert" size={16} />
          <span>{actionError}</span>
        </div>
      ) : null}

      <section className="card" aria-labelledby="member-list-title">
        <div className="section-header">
          <div>
            <h2 id="member-list-title">Member list</h2>
            <p className="note">
              Admins can manage projects, members, and team invitations.
            </p>
          </div>
        </div>

        <ul className="member-list">
          {members.map((member, index) => {
            const isSelf = member.userId === currentUserId;
            const busyRow = busy !== null;
            return (
              <li key={member.userId} className="member-row">
                <span className="av av-sm" data-tone={index % 6} aria-hidden="true">
                  {initials(member.name)}
                </span>
                <span className="member-text">
                  <strong>
                    {member.name}
                    {isSelf ? ' (You)' : ''}
                  </strong>
                  <span>
                    {member.email}
                    {member.division ? ` · ${member.division.name}` : ' · No division'}
                  </span>
                </span>
                {admin ? (
                  <>
                    <select
                      className="form-input member-role"
                      aria-label={`Division for ${member.name}`}
                      value={member.divisionId ?? ''}
                      disabled={busyRow}
                      onChange={(event) => void changeDivision(member, event.target.value)}
                    >
                      <option value="">Unassigned</option>
                      {divisions.map((division) => (
                        <option key={division.id} value={division.id}>
                          {division.name}
                        </option>
                      ))}
                    </select>
                    <select
                      className="form-input member-role"
                      aria-label={`Role for ${member.name}`}
                      value={member.role}
                      disabled={busyRow}
                      onChange={(event) => void changeRole(member, event.target.value as TeamRole)}
                    >
                      <option value="MEMBER" disabled={isSelf && member.role === 'ADMIN' && adminCount <= 1}>
                        Member
                      </option>
                      <option value="ADMIN">Admin</option>
                    </select>
                    {!isSelf ? (
                      <button
                        type="button"
                        className="icon-button small"
                        aria-label={`Remove ${member.name} from team`}
                        title="Remove from team"
                        disabled={busyRow}
                        onClick={() => openDelete(member)}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    ) : null}
                  </>
                ) : (
                  <span className={member.role === 'ADMIN' ? 'badge' : 'badge outline'}>
                    {ROLE_LABELS[member.role]}
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        <div className="member-footer">
          {lastAdmin ? (
            <p className="note" id="last-admin-reason">
              The last admin cannot leave the team. Promote another member to admin first.
            </p>
          ) : (
            <p className="note">You can leave this team at any time.</p>
          )}
          <button
            type="button"
            className="button button-ghost"
            disabled={lastAdmin || leavePending}
            aria-describedby={lastAdmin ? 'last-admin-reason' : undefined}
            onClick={openLeave}
          >
            <Icon name="logout" size={15} />
            Leave team
          </button>
        </div>
      </section>

      {admin ? (
        <section className="card" aria-labelledby="invitations-title">
          <div className="section-header">
            <div>
              <h2 id="invitations-title">Invitations</h2>
              <p className="note">
                Invitations are valid for 7 days and can only be accepted once by the invited email
                address.
              </p>
            </div>
          </div>
          {invitations.length === 0 ? (
            <p className="note">No active invitations yet.</p>
          ) : (
            <ul className="member-list">
              {invitations.map((invitation, index) => (
                <li key={invitation.id} className="member-row member-invitation-row">
                  <span className="av av-sm" data-tone={(index + 2) % 6} aria-hidden="true">
                    {initials(invitation.email)}
                  </span>
                  <span className="member-text">
                    <strong>{invitation.email}</strong>
                    <span>
                      Role: {ROLE_LABELS[invitation.role]}
                      {invitation.division ? ` · Division: ${invitation.division.name}` : ''} ·
                      Expires {formatDate(invitation.expiresAt)}
                    </span>
                  </span>
                  <div className="member-actions">
                    <span
                      className={
                        invitation.status === 'EXPIRED'
                          ? 'badge warning'
                          : 'badge'
                      }
                    >
                      {invitation.status === 'EXPIRED' ? 'Expired' : 'Pending'}
                    </span>
                    <button
                      type="button"
                      className="button button-small"
                      aria-label={`Resend invitation for ${invitation.email}`}
                      disabled={busy !== null}
                      onClick={() => void resend(invitation)}
                    >
                      <Icon name="refresh" size={14} />
                      {busy === `resend:${invitation.id}` ? 'Sending...' : 'Resend'}
                    </button>
                    <button
                      type="button"
                      className="button button-small button-ghost"
                      aria-label={`Cancel invitation for ${invitation.email}`}
                      disabled={busy !== null}
                      onClick={() => openCancel(invitation)}
                    >
                      Cancel
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <Dialog
        open={addOpen}
        close={closeAdd}
        title="Add member"
        description={`Create a member account and add it directly to ${teamName}. The member can sign in with this email and password.`}
        topLabel="Team"
        size="md"
        footer={
          <>
            <button type="button" className="button" onClick={closeAdd} disabled={addPending}>
              Cancel
            </button>
            <button
              type="submit"
              form="form-add-member"
              className="button button-primary"
              disabled={addPending}
            >
              {addPending ? 'Adding...' : 'Add member'}
            </button>
          </>
        }
      >
        <form id="form-add-member" className="form" onSubmit={addMember} noValidate>
          {addError ? (
            <div className="form-alert error" role="alert">
              <Icon name="alert" size={16} />
              <span>{addError}</span>
            </div>
          ) : null}
          <div className="form-field">
            <label className="form-label" htmlFor="add-name">
              Name (username)
            </label>
            <input
              id="add-name"
              name="name"
              type="text"
              className="form-input"
              autoComplete="off"
              required
              maxLength={120}
              value={addName}
              onChange={(event) => setAddName(event.target.value)}
              aria-invalid={addFieldErrors.name ? true : undefined}
              aria-describedby={
                addFieldErrors.name ? 'add-name-error' : 'add-name-hint'
              }
            />
            {addFieldErrors.name ? (
              <p id="add-name-error" className="form-error" role="alert">
                {addFieldErrors.name}
              </p>
            ) : (
              <p id="add-name-hint" className="form-hint">
                The name shown on the Board and in the member list.
              </p>
            )}
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="add-email">
              Email
            </label>
            <input
              id="add-email"
              name="email"
              type="email"
              className="form-input"
              autoComplete="off"
              inputMode="email"
              required
              value={addEmail}
              onChange={(event) => setAddEmail(event.target.value)}
              aria-invalid={addFieldErrors.email ? true : undefined}
              aria-describedby={
                addFieldErrors.email ? 'add-email-error' : 'add-email-hint'
              }
            />
            {addFieldErrors.email ? (
              <p id="add-email-error" className="form-error" role="alert">
                {addFieldErrors.email}
              </p>
            ) : (
              <p id="add-email-hint" className="form-hint">
                Email is not case-sensitive. Use an email that is not registered yet.
              </p>
            )}
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="add-password">
              Password
            </label>
            <input
              id="add-password"
              name="password"
              type="password"
              className="form-input"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              value={addPassword}
              onChange={(event) => setAddPassword(event.target.value)}
              aria-invalid={addFieldErrors.password ? true : undefined}
              aria-describedby={
                addFieldErrors.password ? 'add-password-error' : 'add-password-hint'
              }
            />
            {addFieldErrors.password ? (
              <p id="add-password-error" className="form-error" role="alert">
                {addFieldErrors.password}
              </p>
            ) : (
              <p id="add-password-hint" className="form-hint">
                At least 8 characters. Give this password to the member so they can sign in.
              </p>
            )}
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="add-role">
              Role
            </label>
            <select
              id="add-role"
              name="role"
              className="form-input"
              value={addRole}
              onChange={(event) => setAddRole(event.target.value as TeamRole)}
              aria-invalid={addFieldErrors.role ? true : undefined}
              aria-describedby={
                addFieldErrors.role ? 'add-role-error' : 'add-role-hint'
              }
            >
              <option value="MEMBER">Member</option>
              <option value="ADMIN">Admin</option>
            </select>
            {addFieldErrors.role ? (
              <p id="add-role-error" className="form-error" role="alert">
                {addFieldErrors.role}
              </p>
            ) : (
              <p id="add-role-hint" className="form-hint">
                Admins can manage projects, members, and team invitations.
              </p>
            )}
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="add-division">
              Division <span className="form-hint">(optional)</span>
            </label>
            <select
              id="add-division"
              name="divisionId"
              className="form-input"
              value={addDivisionId}
              onChange={(event) => setAddDivisionId(event.target.value)}
              aria-invalid={addFieldErrors.divisionId ? true : undefined}
              aria-describedby={
                addFieldErrors.divisionId ? 'add-division-error' : 'add-division-hint'
              }
            >
              <option value="">Unassigned</option>
              {divisions.map((division) => (
                <option key={division.id} value={division.id}>
                  {division.name}
                </option>
              ))}
            </select>
            {addFieldErrors.divisionId ? (
              <p id="add-division-error" className="form-error" role="alert">
                {addFieldErrors.divisionId}
              </p>
            ) : (
              <p id="add-division-hint" className="form-hint">
                Divisions can be managed on the Divisions page.
              </p>
            )}
          </div>
        </form>
      </Dialog>

      <Dialog
        open={inviteOpen}
        close={closeInvite}
        title="Invite member"
        description={`Send an invitation link to join ${teamName}. The link is valid for 7 days.`}
        topLabel="Team"
        size="md"
        footer={
          <>
            <button type="button" className="button" onClick={closeInvite} disabled={invitePending}>
              Cancel
            </button>
            <button
              type="submit"
              form="form-invite"
              className="button button-primary"
              disabled={invitePending}
            >
              {invitePending ? 'Sending...' : 'Send invitation'}
            </button>
          </>
        }
      >
        <form id="form-invite" className="form" onSubmit={sendInvitation} noValidate>
          {inviteError ? (
            <div className="form-alert error" role="alert">
              <Icon name="alert" size={16} />
              <span>{inviteError}</span>
            </div>
          ) : null}
          <div className="form-field">
            <label className="form-label" htmlFor="invite-email">
              Email
            </label>
            <input
              id="invite-email"
              name="email"
              type="email"
              className="form-input"
              autoComplete="off"
              inputMode="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={inviteFieldErrors.email ? true : undefined}
              aria-describedby={
                inviteFieldErrors.email ? 'invite-email-error' : 'invite-email-hint'
              }
            />
            {inviteFieldErrors.email ? (
              <p id="invite-email-error" className="form-error" role="alert">
                {inviteFieldErrors.email}
              </p>
            ) : (
              <p id="invite-email-hint" className="form-hint">
                Email is not case-sensitive.
              </p>
            )}
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="invite-role">
              Role
            </label>
            <select
              id="invite-role"
              name="role"
              className="form-input"
              value={inviteRole}
              onChange={(event) => setInviteRole(event.target.value as TeamRole)}
              aria-describedby="invite-role-hint"
            >
              <option value="MEMBER">Member</option>
              <option value="ADMIN">Admin</option>
            </select>
            <p id="invite-role-hint" className="form-hint">
              Admins can manage projects, members, and team invitations.
            </p>
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="invite-division">
              Division <span className="form-hint">(optional)</span>
            </label>
            <select
              id="invite-division"
              name="divisionId"
              className="form-input"
              value={inviteDivisionId}
              onChange={(event) => setInviteDivisionId(event.target.value)}
              aria-invalid={inviteFieldErrors.divisionId ? true : undefined}
              aria-describedby={
                inviteFieldErrors.divisionId ? 'invite-division-error' : 'invite-division-hint'
              }
            >
              <option value="">Unassigned</option>
              {divisions.map((division) => (
                <option key={division.id} value={division.id}>
                  {division.name}
                </option>
              ))}
            </select>
            {inviteFieldErrors.divisionId ? (
              <p id="invite-division-error" className="form-error" role="alert">
                {inviteFieldErrors.divisionId}
              </p>
            ) : (
              <p id="invite-division-hint" className="form-hint">
                Applied automatically when the invitation is accepted.
              </p>
            )}
          </div>
        </form>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        close={closeDelete}
        title={deleteTarget ? `Delete ${deleteTarget.name}?` : 'Delete member'}
        description={
          deleteTarget
            ? `${deleteTarget.email} will no longer be able to access this team.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <button type="button" className="button" onClick={closeDelete} disabled={deletePending}>
              Cancel
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={() => void removeMember()}
              disabled={deletePending}
            >
              {deletePending ? 'Deleting...' : 'Delete member'}
            </button>
          </>
        }
      >
        {deleteError ? (
          <div className="form-alert error" role="alert">
            <Icon name="alert" size={16} />
            <span>{deleteError}</span>
          </div>
        ) : (
          <p className="note">
            Tasks previously assigned to this member remain saved on the Board.
          </p>
        )}
      </Dialog>

      <Dialog
        open={cancelTarget !== null}
        close={closeCancel}
        title="Cancel invitation?"
        description={
          cancelTarget
            ? `The invitation link for ${cancelTarget.email} can no longer be used.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <button type="button" className="button" onClick={closeCancel} disabled={cancelPending}>
              Back
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={() => void revokeInvitation()}
              disabled={cancelPending}
            >
              {cancelPending ? 'Cancelling...' : 'Cancel invitation'}
            </button>
          </>
        }
      >
        {cancelError ? (
          <div className="form-alert error" role="alert">
            <Icon name="alert" size={16} />
            <span>{cancelError}</span>
          </div>
        ) : (
          <p className="note">
            Admins can send a new invitation at any time after this invitation is cancelled.
          </p>
        )}
      </Dialog>

      <Dialog
        open={leaveOpen}
        close={closeLeave}
        title={`Leave ${teamName}?`}
        description="You will no longer be able to access this team's projects and tasks until you are invited back."
        size="sm"
        footer={
          <>
            <button type="button" className="button" onClick={closeLeave} disabled={leavePending}>
              Cancel
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={() => void leaveTeam()}
              disabled={leavePending}
            >
              {leavePending ? 'Processing...' : 'Leave team'}
            </button>
          </>
        }
      >
        {leaveError ? (
          <div className="form-alert error" role="alert">
            <Icon name="alert" size={16} />
            <span>{leaveError}</span>
          </div>
        ) : (
          <p className="note">
            If you belong to another team, that other team will become the active team.
          </p>
        )}
      </Dialog>
    </>
  );
}
