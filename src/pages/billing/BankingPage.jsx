import { useEffect, useState } from 'react';
import { Eye, EyeOff, History, Landmark, Loader2, Pencil, Plus, RefreshCw, ShieldCheck, Trash2, Wallet } from 'lucide-react';
import { BookmarkPage, EmptyState, SectionHeader } from '../../components/BookmarkPage';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import Dialog from '../../components/requests/Dialog';
import BankAccountForm from '../../components/billing/BankAccountForm';
import { useBankAccounts } from '../../hooks/useBankAccounts';
import { useToast } from '../../hooks/useToast';
import { bankingService } from '../../services/bankingService';
import { findCountry } from '../../utils/countries';
import { labelFor } from '../../utils/constants';
import {
  BANK_ACCOUNT_STATUSES,
  BANK_ACCOUNT_TYPES,
  PAYMENT_METHODS,
  bankingErrorMessage,
  formatAccountNumber,
  formatAddress,
  maskAccountNumber,
} from '../../utils/banking';
import { cn } from '../../utils/cn';
import { IS_DEMO_MODE } from '../../config';

const NOT_PROVIDED = <span className="font-normal text-slate-400">Not provided</span>;
const REVEAL_SECONDS = 30;
const countryName = (c) => findCountry(c)?.name ?? c;

function StatusPill({ status }) {
  const meta = BANK_ACCOUNT_STATUSES[status];
  if (!meta) return null;
  return (
    <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', meta.className)}>
      {meta.label}
    </span>
  );
}

function Detail({ label, children, className }) {
  return (
    <div className={className}>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 break-words font-medium text-slate-900">{children || NOT_PROVIDED}</dd>
    </div>
  );
}

function Address({ address }) {
  const text = formatAddress(address, countryName);
  return text ? <span className="whitespace-pre-line">{text}</span> : null;
}

/**
 * Masked by default. "Show" asks the backend for the full number, keeps it in this component's state only,
 * and hides it again after 30 seconds, on "Hide", or when the component goes away.
 */
function AccountNumber({ account, canReveal }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!value) return undefined;
    const timer = setTimeout(() => setValue(''), REVEAL_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [value]);

  const show = async () => {
    setBusy(true);
    setError('');
    try {
      setValue(await bankingService.revealAccountNumber(account.id));
    } catch (err) {
      setError(bankingErrorMessage(err, { 404: 'This bank account no longer exists.' }, 'Could not show the full number.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <span className="flex flex-wrap items-center gap-2">
        <span className="break-all font-mono">
          {value ? formatAccountNumber(value, account.accountNumberType) : maskAccountNumber(account.accountNumberLast4)}
        </span>
        {canReveal && (
          <button
            type="button"
            onClick={value ? () => setValue('') : show}
            disabled={busy}
            aria-label={value ? 'Hide full account number' : 'Show full account number'}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : value ? (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {value ? 'Hide' : 'Show'}
          </button>
        )}
      </span>
      {value && (
        <span className="mt-0.5 block text-xs font-normal text-slate-500">Hides automatically after {REVEAL_SECONDS} seconds.</span>
      )}
      {error && <span className="mt-0.5 block text-xs font-medium text-red-600">{error}</span>}
    </>
  );
}

function BankAccountDetails({ account, canManage, onEdit, onDelete }) {
  const numberLabel = account.accountNumberType === 'IBAN' ? 'IBAN' : 'Account number';
  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
            <span className="break-words">{account.bankName}</span>
            <span className="font-mono text-slate-500">{maskAccountNumber(account.accountNumberLast4)}</span>
            {account.primary && (
              <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-700">Default</span>
            )}
          </p>
          <div className="mt-1.5">
            <StatusPill status={account.status} />
          </div>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" icon={Pencil} onClick={() => onEdit(account)}>
              Edit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={Trash2}
              onClick={() => onDelete(account)}
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              Delete
            </Button>
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Beneficiary</p>
          <dl className="mt-2 grid gap-4 text-sm">
            <Detail label="Beneficiary full name">{account.beneficiaryName}</Detail>
            <Detail label="Beneficiary address">
              <Address address={account.beneficiaryAddress} />
            </Detail>
            <Detail label={numberLabel}>
              {/* Keyed on updatedAt so an edit always re-masks */}
              <AccountNumber key={account.updatedAt} account={account} canReveal={canManage} />
            </Detail>
            <Detail label="Account type">{labelFor(BANK_ACCOUNT_TYPES, account.accountType)}</Detail>
          </dl>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Bank</p>
          <dl className="mt-2 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <Detail label="Bank name">{account.bankName}</Detail>
            <Detail label="SWIFT / BIC code">{account.swiftCode && <span className="font-mono">{account.swiftCode}</span>}</Detail>
            <Detail label="Branch name">{account.branchName}</Detail>
            <Detail label="IFSC code">{account.ifscCode && <span className="font-mono">{account.ifscCode}</span>}</Detail>
            <Detail label="MICR code">{account.micrCode && <span className="font-mono">{account.micrCode}</span>}</Detail>
            <Detail label="CIF / Customer ID">
              {account.customerIdLast4 && <span className="font-mono">{maskAccountNumber(account.customerIdLast4)}</span>}
            </Detail>
            <Detail label="Bank branch address" className="sm:col-span-2 lg:col-span-1 xl:col-span-2">
              <Address address={account.bankBranchAddress} />
            </Detail>
          </dl>
        </div>
      </div>
    </li>
  );
}

export default function BankingPage() {
  const toast = useToast();
  const { accounts, configured, loading, error, refresh } = useBankAccounts();
  // { mode: 'add' } | { mode: 'edit', account } | null
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const primary = accounts.find((a) => a.primary) ?? null;
  const canManage = configured;

  const closeDelete = () => {
    if (deleteBusy) return;
    setDeleting(null);
    setDeleteError('');
  };

  const confirmDelete = async () => {
    setDeleteBusy(true);
    setDeleteError('');
    try {
      await bankingService.deleteAccount(deleting.id);
      toast.success('Bank account deleted', `${deleting.bankName} ${maskAccountNumber(deleting.accountNumberLast4)} was removed.`);
      setDeleting(null);
      // Reload so a newly promoted default account shows correctly
      await refresh({ silent: true });
    } catch (err) {
      setDeleteError(
        bankingErrorMessage(
          err,
          { 404: 'This bank account no longer exists. Refresh the page to see the latest details.' },
          'We couldn’t delete the bank account. Nothing was changed.',
        ),
      );
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleSaved = async () => {
    setEditor(null);
    // Saving can move the default flag between accounts, so reload from the backend rather than patching one row
    await refresh({ silent: true });
  };

  // Always clickable: without an encryption key the form still opens, explains why it can't save, and the backend
  // refuses the save (503) rather than storing anything unencrypted.
  const addButton = (
    <Button size="sm" icon={Plus} onClick={() => setEditor({ mode: 'add' })}>
      Add Bank Account
    </Button>
  );

  let content;
  if (IS_DEMO_MODE) {
    content = (
      <EmptyState icon={Landmark} title="Not available in demo mode">
        Banking details are stored on the server, which demo mode does not use.
      </EmptyState>
    );
  } else if (loading) {
    content = (
      <div className="card flex items-center gap-3 p-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading banking details…
      </div>
    );
  } else if (error) {
    content = (
      <Alert
        type="error"
        title="Banking details unavailable"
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
        {!configured && (
          <Alert type="warning" title="Secure storage isn’t configured yet">
            Bank accounts can’t be added or changed until your platform administrator enables encrypted storage on the
            server. No banking details will be saved until then.
          </Alert>
        )}

        <section className="card p-6" aria-labelledby="bank-accounts-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionHeader id="bank-accounts-heading" icon={Landmark} title="Bank account information" />
            {accounts.length > 0 && addButton}
          </div>
          {accounts.length === 0 ? (
            <div className="mt-5 flex flex-col items-center rounded-xl border border-dashed border-slate-200 px-6 py-10 text-center">
              <p className="text-sm font-semibold text-slate-900">No bank account on file</p>
              <p className="mt-1 max-w-md text-sm leading-relaxed text-slate-500">
                Add the bank account your company should be paid into. Account numbers are encrypted and masked unless you
                choose to show them.
              </p>
              <div className="mt-5">{addButton}</div>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-slate-100">
              {accounts.map((account) => (
                <BankAccountDetails
                  key={account.id}
                  account={account}
                  canManage={canManage}
                  onEdit={(a) => setEditor({ mode: 'edit', account: a })}
                  onDelete={(a) => setDeleting(a)}
                />
              ))}
            </ul>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-5">
          <section className="card p-6 lg:col-span-2" aria-labelledby="payment-info-heading">
            <SectionHeader id="payment-info-heading" icon={Wallet} title="Payment information" />
            {primary ? (
              <dl className="mt-5 grid gap-4 text-sm">
                <Detail label="Payment method">{labelFor(PAYMENT_METHODS, primary.paymentMethod)}</Detail>
                <Detail label="Currency">{primary.currency}</Detail>
                <Detail label="Payment status">
                  <StatusPill status={primary.status} />
                  {primary.status === 'PENDING_VERIFICATION' && (
                    <span className="mt-1 block text-xs font-normal text-slate-500">
                      Payments start once the platform team has verified your default account.
                    </span>
                  )}
                </Detail>
                <Detail label="Paid into">
                  {primary.bankName} <span className="font-mono text-slate-500">{maskAccountNumber(primary.accountNumberLast4)}</span>
                </Detail>
              </dl>
            ) : (
              <p className="mt-5 text-sm text-slate-500">Not set up. Add a bank account to choose a payment method and currency.</p>
            )}
          </section>

          <section className="card p-6 lg:col-span-3" aria-labelledby="payment-history-heading">
            <SectionHeader id="payment-history-heading" icon={History} title="Payment history" />
            <div className="mt-5 flex flex-col items-center rounded-xl border border-dashed border-slate-200 px-6 py-10 text-center">
              <p className="text-sm font-semibold text-slate-900">No payment history available</p>
              <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-500">There are no payment records for your company yet.</p>
            </div>
          </section>
        </div>
      </>
    );
  }

  return (
    <BookmarkPage section="Billing" title="Banking" description="Manage the bank accounts and payment details for your company.">
      {!IS_DEMO_MODE && (
        <p className="flex items-start gap-2 text-xs text-slate-500">
          <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          Banking details are encrypted on the server and visible only to your company. Account numbers are masked by default.
        </p>
      )}
      {content}

      {editor && (
        <Dialog
          title={editor.mode === 'edit' ? 'Edit Bank Account' : 'Add Bank Account'}
          description="Fields marked * are required."
          widthClassName="max-w-2xl"
          onClose={() => setEditor(null)}
        >
          <BankAccountForm
            account={editor.mode === 'edit' ? editor.account : undefined}
            isFirst={editor.mode === 'add' && accounts.length === 0}
            configured={configured}
            onSaved={handleSaved}
            onCancel={() => setEditor(null)}
          />
        </Dialog>
      )}

      {deleting && (
        <Dialog title="Delete bank account?" onClose={closeDelete}>
          <div className="space-y-5">
            {deleteError && <Alert type="error">{deleteError}</Alert>}
            <p className="text-sm leading-relaxed text-slate-600">
              <span className="font-semibold text-slate-900">
                {deleting.bankName} {maskAccountNumber(deleting.accountNumberLast4)}
              </span>{' '}
              will be permanently removed.
              {deleting.primary && accounts.length > 1 && ' Your oldest remaining account will become the default for payments.'}
              {deleting.primary && accounts.length === 1 && ' You will have no account to receive payments until you add one.'}
            </p>
            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={closeDelete} disabled={deleteBusy}>
                Cancel
              </Button>
              <Button variant="danger" icon={Trash2} loading={deleteBusy} loadingText="Deleting…" onClick={confirmDelete}>
                Delete account
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </BookmarkPage>
  );
}
