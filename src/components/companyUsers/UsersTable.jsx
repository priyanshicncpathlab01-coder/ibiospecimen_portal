import { Eye, Pencil, RotateCw, UserCheck, UserX } from 'lucide-react';
import { cn } from '../../utils/cn';
import { ACCOUNT_STATUSES, INVITATION_STATUSES, formatDate, roleLabel } from '../../utils/companyUsers';

export function Pill({ meta }) {
  if (!meta) return <span className="text-slate-400">—</span>;
  return (
    <span className={cn('inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', meta.className)}>
      {meta.label}
    </span>
  );
}

const actionClass =
  'inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 disabled:cursor-not-allowed disabled:opacity-50';

function ActionButton({ icon: Icon, label, srLabel, onClick, tone = 'default', disabled, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={srLabel}
      className={cn(
        actionClass,
        tone === 'danger' ? 'text-red-600 hover:bg-red-50' : 'text-navy-700 hover:bg-navy-50',
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </button>
  );
}

/** Which actions a row offers. The backend enforces the same rules; this only hides what can't be used. */
function RowActions({ row, canManage, emailConfigured, isSelf, onView, onEdit, onToggleStatus, onResend, busy }) {
  const who = row.fullName || row.email;
  const manageable = canManage && row.kind === 'user' && !row.owner && !isSelf;
  return (
    <div className="flex flex-wrap items-center gap-1">
      <ActionButton icon={Eye} label="View" srLabel={`View ${who}`} onClick={() => onView(row)} />
      {manageable && (
        <>
          <ActionButton icon={Pencil} label="Edit" srLabel={`Edit role of ${who}`} onClick={() => onEdit(row)} />
          {row.accountStatus === 'ACTIVE' ? (
            <ActionButton icon={UserX} label="Deactivate" srLabel={`Deactivate ${who}`} tone="danger" onClick={() => onToggleStatus(row)} />
          ) : (
            <ActionButton icon={UserCheck} label="Activate" srLabel={`Activate ${who}`} onClick={() => onToggleStatus(row)} />
          )}
        </>
      )}
      {canManage && row.kind === 'invitation' && (
        <ActionButton
          icon={RotateCw}
          label={busy ? 'Sending…' : 'Resend'}
          srLabel={`Resend invitation to ${row.email}`}
          onClick={() => onResend(row)}
          disabled={busy || !emailConfigured}
          title={!emailConfigured ? 'Email delivery isn’t configured on the server' : undefined}
        />
      )}
    </div>
  );
}

function NameCell({ row, isSelf }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className={cn('font-semibold', row.fullName ? 'text-slate-900' : 'font-normal italic text-slate-400')}>
        {row.fullName || 'Name not provided'}
      </span>
      {row.owner && <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-700">Owner</span>}
      {isSelf && <span className="rounded-full bg-cyan-50 px-2 py-0.5 text-[11px] font-semibold text-cyan-800">You</span>}
    </span>
  );
}

/** Users and open invitations: a table on wide screens, stacked cards on phones. */
export default function UsersTable({ rows, currentUserEmail, resendingId, ...actionProps }) {
  const selfOf = (row) => row.kind === 'user' && row.email === currentUserEmail;
  const busyOf = (row) => row.kind === 'invitation' && resendingId === row.id;

  return (
    <div className="card overflow-hidden">
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="px-5 py-3">User name</th>
              <th scope="col" className="px-5 py-3">Email address</th>
              <th scope="col" className="px-5 py-3">Role</th>
              <th scope="col" className="px-5 py-3">Invitation status</th>
              <th scope="col" className="px-5 py-3">Account status</th>
              <th scope="col" className="px-5 py-3">Joined date</th>
              <th scope="col" className="px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={row.key} className="align-middle hover:bg-slate-50">
                <td className="px-5 py-3.5">
                  <NameCell row={row} isSelf={selfOf(row)} />
                </td>
                <td className="max-w-[16rem] truncate px-5 py-3.5 text-slate-700" title={row.email}>{row.email}</td>
                <td className="whitespace-nowrap px-5 py-3.5 text-slate-700">{roleLabel(row.role)}</td>
                <td className="px-5 py-3.5"><Pill meta={INVITATION_STATUSES[row.invitationStatus]} /></td>
                <td className="px-5 py-3.5"><Pill meta={ACCOUNT_STATUSES[row.accountStatus]} /></td>
                <td className="whitespace-nowrap px-5 py-3.5 text-slate-500">
                  {formatDate(row.joinedAt) || <span className="text-slate-400">—</span>}
                </td>
                <td className="px-4 py-2.5">
                  <RowActions row={row} isSelf={selfOf(row)} busy={busyOf(row)} {...actionProps} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 lg:hidden">
        {rows.map((row) => (
          <li key={row.key} className="px-4 py-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <NameCell row={row} isSelf={selfOf(row)} />
                <p className="mt-0.5 break-all text-sm text-slate-600">{row.email}</p>
              </div>
              <span className="text-xs font-medium text-slate-500">{roleLabel(row.role)}</span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-slate-500">Invitation</dt>
                <dd className="mt-0.5"><Pill meta={INVITATION_STATUSES[row.invitationStatus]} /></dd>
              </div>
              <div>
                <dt className="text-slate-500">Account</dt>
                <dd className="mt-0.5"><Pill meta={ACCOUNT_STATUSES[row.accountStatus]} /></dd>
              </div>
              <div>
                <dt className="text-slate-500">Joined</dt>
                <dd className="mt-0.5 font-medium text-slate-700">{formatDate(row.joinedAt) || '—'}</dd>
              </div>
            </dl>
            <div className="-ml-2 mt-3">
              <RowActions row={row} isSelf={selfOf(row)} busy={busyOf(row)} {...actionProps} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
