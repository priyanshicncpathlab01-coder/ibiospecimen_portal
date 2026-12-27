import { useState } from 'react';
import { Loader2, Lock, MailWarning, Pencil, RefreshCw, UserCheck, UserPlus, Users, UserX } from 'lucide-react';
import { BookmarkPage, EmptyState } from '../../components/BookmarkPage';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import Select from '../../components/Select';
import Dialog from '../../components/requests/Dialog';
import InviteUserForm from '../../components/companyUsers/InviteUserForm';
import UsersTable, { Pill } from '../../components/companyUsers/UsersTable';
import { useCompanyUsers } from '../../hooks/useCompanyUsers';
import { useToast } from '../../hooks/useToast';
import { companyUserService } from '../../services/companyUserService';
import {
  ACCOUNT_STATUSES,
  COMPANY_ROLES,
  INVITATION_STATUSES,
  buildRows,
  companyUsersErrorMessage,
  formatDate,
  roleLabel,
} from '../../utils/companyUsers';
import { IS_DEMO_MODE } from '../../config';

const DESCRIPTION = 'Manage your company team members and control their access to the supplier portal.';

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 break-words font-medium text-slate-900">{children || <span className="font-normal text-slate-400">—</span>}</dd>
    </div>
  );
}

function ViewDialog({ row, onClose }) {
  const inv = row.invitation;
  return (
    <Dialog title={row.fullName || row.email} description={row.kind === 'invitation' ? 'Invitation' : 'Team member'} onClose={onClose}>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Detail label="User name">{row.fullName}</Detail>
        <Detail label="Email address">{row.email}</Detail>
        <Detail label="Role">
          {roleLabel(row.role)}
          {row.owner && <span className="block text-xs font-normal text-slate-500">Registered the company account</span>}
        </Detail>
        <Detail label="Invitation status"><Pill meta={INVITATION_STATUSES[row.invitationStatus]} /></Detail>
        {row.kind === 'user' && (
          <>
            <Detail label="Account status"><Pill meta={ACCOUNT_STATUSES[row.accountStatus]} /></Detail>
            <Detail label="Joined date">{formatDate(row.joinedAt)}</Detail>
          </>
        )}
        {inv && (
          <>
            <Detail label="Invited by">{inv.invitedByEmail}</Detail>
            <Detail label="First sent">{formatDate(inv.createdAt, true)}</Detail>
            <Detail label="Last sent">
              {formatDate(inv.lastSentAt, true)}
              {inv.sendCount > 1 && <span className="block text-xs font-normal text-slate-500">Sent {inv.sendCount} times</span>}
            </Detail>
            <Detail label={inv.status === 'EXPIRED' ? 'Expired' : 'Expires'}>{formatDate(inv.expiresAt, true)}</Detail>
            {inv.personalMessage && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Personal message</dt>
                <dd className="mt-0.5 whitespace-pre-line text-slate-700">{inv.personalMessage}</dd>
              </div>
            )}
          </>
        )}
      </dl>
      <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Dialog>
  );
}

function EditRoleDialog({ row, onClose, onSaved }) {
  const [role, setRole] = useState(row.role);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSaved(await companyUserService.updateRole(row.id, role));
    } catch (err) {
      setError(companyUsersErrorMessage(err, { 404: 'This user no longer exists. Refresh the page.' }, 'We couldn’t change the role. Nothing was changed.'));
      setBusy(false);
    }
  };

  return (
    <Dialog title="Edit user role" description={row.fullName ? `${row.fullName} · ${row.email}` : row.email} onClose={() => !busy && onClose()}>
      <form onSubmit={save} className="space-y-5">
        {error && <Alert type="error">{error}</Alert>}
        <Select
          label="User role"
          required
          options={COMPANY_ROLES}
          value={role}
          onChange={(e) => setRole(e.target.value)}
          hint={COMPANY_ROLES.find((r) => r.value === role)?.description}
        />
        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" icon={Pencil} loading={busy} loadingText="Saving…" disabled={role === row.role}>
            Save role
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function StatusDialog({ row, onClose, onSaved }) {
  const deactivating = row.accountStatus === 'ACTIVE';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onSaved(await companyUserService.updateStatus(row.id, deactivating ? 'INACTIVE' : 'ACTIVE'));
    } catch (err) {
      setError(companyUsersErrorMessage(err, { 404: 'This user no longer exists. Refresh the page.' }, 'We couldn’t update the account. Nothing was changed.'));
      setBusy(false);
    }
  };

  const who = <span className="font-semibold text-slate-900">{row.fullName || row.email}</span>;
  return (
    <Dialog title={deactivating ? 'Deactivate user?' : 'Activate user?'} onClose={() => !busy && onClose()}>
      <div className="space-y-5">
        {error && <Alert type="error">{error}</Alert>}
        <p className="text-sm leading-relaxed text-slate-600">
          {deactivating ? (
            <>{who} will be signed out and won’t be able to sign in to the supplier portal until reactivated. Their account and history are kept.</>
          ) : (
            <>{who} will be able to sign in again with their existing password and current role ({roleLabel(row.role)}).</>
          )}
        </p>
        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button
            variant={deactivating ? 'danger' : 'primary'}
            icon={deactivating ? UserX : UserCheck}
            loading={busy}
            loadingText={deactivating ? 'Deactivating…' : 'Activating…'}
            onClick={confirm}
          >
            {deactivating ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export default function ManageUsersPage() {
  const toast = useToast();
  const { users, invitations, canManage, emailConfigured, currentUserEmail, loading, error, forbidden, refresh } = useCompanyUsers();
  const [inviting, setInviting] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [editing, setEditing] = useState(null);
  const [toggling, setToggling] = useState(null);
  const [resendingId, setResendingId] = useState(null);

  const rows = buildRows(users, invitations);
  const hasTeam = rows.length > 1;
  const ready = !IS_DEMO_MODE && !loading && !error && !forbidden;
  // Not gated on emailConfigured: the dialog still opens, and the backend's 503 explanation is shown inside it.
  const canInvite = ready && canManage;

  const inviteButton = (
    <Button
      icon={UserPlus}
      onClick={() => setInviting(true)}
      disabled={!canInvite}
      title={ready && canManage && !emailConfigured ? 'Email delivery isn’t configured on the server yet' : undefined}
    >
      Invite New User
    </Button>
  );

  const handleSent = async (invitation) => {
    setInviting(false);
    toast.success('Invitation sent', `An invitation email was sent to ${invitation.email}.`);
    await refresh({ silent: true });
  };

  const handleRoleSaved = async (user) => {
    setEditing(null);
    toast.success('Role updated', `${user.fullName || user.email} is now ${roleLabel(user.role)}.`);
    await refresh({ silent: true });
  };

  const handleStatusSaved = async (user) => {
    setToggling(null);
    toast.success(
      user.accountStatus === 'ACTIVE' ? 'User activated' : 'User deactivated',
      `${user.fullName || user.email} is now ${ACCOUNT_STATUSES[user.accountStatus].label.toLowerCase()}.`,
    );
    await refresh({ silent: true });
  };

  const resend = async (row) => {
    setResendingId(row.id);
    try {
      const inv = await companyUserService.resendInvitation(row.id);
      toast.success('Invitation resent', `A new link was sent to ${inv.email}. It expires on ${formatDate(inv.expiresAt, true)}.`);
      await refresh({ silent: true });
    } catch (err) {
      toast.error(
        'Invitation not resent',
        companyUsersErrorMessage(err, { 404: 'This invitation no longer exists.' }, 'We couldn’t resend the invitation.'),
      );
    } finally {
      setResendingId(null);
    }
  };

  let content;
  if (IS_DEMO_MODE) {
    content = (
      <EmptyState icon={Users} title="Not available in demo mode">
        Company users and invitations are stored on the server, which demo mode does not use.
      </EmptyState>
    );
  } else if (loading) {
    content = (
      <div className="card flex items-center gap-3 p-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading company users…
      </div>
    );
  } else if (forbidden) {
    content = (
      <EmptyState icon={Lock} title="You don’t have access to Manage Users">
        Only Company Admins and Managers can view your company’s team members. Ask your company admin if you need access.
      </EmptyState>
    );
  } else if (error) {
    content = (
      <Alert
        type="error"
        title="Company users unavailable"
        action={
          <Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => refresh()}>
            Try again
          </Button>
        }
      >
        {error}
      </Alert>
    );
  } else {
    content = (
      <>
        {canManage && !emailConfigured && (
          <Alert type="warning" title="Invitation emails aren’t set up yet">
            <span className="inline-flex items-start gap-1.5">
              <MailWarning className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Outgoing email isn’t configured on the server, so invitations can’t be sent. Ask your platform administrator
              to configure email delivery. No invitations will be created until then.
            </span>
          </Alert>
        )}
        {!canManage && (
          <Alert type="info">You can view your team. Only Company Admins can invite users or change roles and access.</Alert>
        )}

        <UsersTable
          rows={rows}
          currentUserEmail={currentUserEmail}
          canManage={canManage}
          emailConfigured={emailConfigured}
          resendingId={resendingId}
          onView={setViewing}
          onEdit={setEditing}
          onToggleStatus={setToggling}
          onResend={resend}
        />

        {!hasTeam && (
          <EmptyState
            icon={Users}
            title="No additional team members yet"
            action={canManage ? inviteButton : undefined}
          >
            {canManage
              ? 'Invite colleagues by email and choose what they can access. They’ll appear here once invited.'
              : 'Your company admin hasn’t invited anyone else yet.'}
          </EmptyState>
        )}
      </>
    );
  }

  return (
    <BookmarkPage section="Billing" title="Manage Users" description={DESCRIPTION} actions={inviteButton}>
      {content}

      {inviting && (
        <Dialog title="Invite New User" description="Fields marked * are required." onClose={() => setInviting(false)}>
          <InviteUserForm onSent={handleSent} onCancel={() => setInviting(false)} />
        </Dialog>
      )}
      {viewing && <ViewDialog row={viewing} onClose={() => setViewing(null)} />}
      {editing && <EditRoleDialog row={editing} onClose={() => setEditing(null)} onSaved={handleRoleSaved} />}
      {toggling && <StatusDialog row={toggling} onClose={() => setToggling(null)} onSaved={handleStatusSaved} />}
    </BookmarkPage>
  );
}
