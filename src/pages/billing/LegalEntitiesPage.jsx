import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Pencil, Plus, RefreshCw, Save, Scale, Trash2 } from 'lucide-react';
import { BookmarkPage, EmptyState, SectionHeader } from '../../components/BookmarkPage';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import Input from '../../components/Input';
import Dialog from '../../components/requests/Dialog';
import AddressCard from '../../components/proposals/AddressCard';
import { AddressFields } from '../../components/billing/BankAccountForm';
import { legalEntityService } from '../../services/legalEntityService';
import { getErrorMessage, getFieldErrors } from '../../services/errors';
import { useToast } from '../../hooks/useToast';
import { IS_DEMO_MODE } from '../../config';

const UNSAVED_PROPOSAL_KEY = 'proposal:unsaved';
const emptyAddress = { street: '', city: '', state: '', postalCode: '', country: '' };

function LegalEntityForm({ entity, onSaved, onCancel }) {
  const toast = useToast();
  const [formError, setFormError] = useState('');
  const inFlight = useRef(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    mode: 'onTouched',
    defaultValues: {
      legalName: entity?.legalName ?? '',
      billingAddress: entity
        ? {
            street: entity.billingAddress.street ?? '',
            city: entity.billingAddress.city ?? '',
            state: entity.billingAddress.state ?? '',
            postalCode: entity.billingAddress.postalCode ?? '',
            country: entity.billingAddress.country ?? '',
          }
        : emptyAddress,
    },
  });

  const onSubmit = async (values) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setFormError('');
    const payload = {
      legalName: values.legalName.trim(),
      billingAddress: Object.fromEntries(Object.entries(values.billingAddress).map(([k, v]) => [k, String(v).trim()])),
    };
    try {
      const saved = entity ? await legalEntityService.update(entity.id, payload) : await legalEntityService.create(payload);
      toast.success(entity ? 'Legal entity updated' : 'Legal entity added');
      onSaved(saved);
    } catch (error) {
      getFieldErrors(error).forEach(({ field, message }, index) => setError(field, { type: 'server', message }, { shouldFocus: index === 0 }));
      setFormError(getErrorMessage(error, { 404: 'This legal entity no longer exists.' }, 'We couldn’t save the legal entity.'));
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate autoComplete="off" className="space-y-5">
      {formError && <Alert type="error">{formError}</Alert>}
      <Input
        label="Legal entity name"
        required
        hint="The registered legal name that will enter into SOWs and invoice for them."
        error={errors.legalName?.message}
        {...register('legalName', {
          validate: (v) => (String(v ?? '').trim() ? true : 'Please enter the legal entity name'),
          maxLength: { value: 200, message: 'Keep this under 200 characters' },
        })}
      />
      <AddressFields name="billingAddress" label="Billing address" register={register} errors={errors} />
      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" icon={Save} loading={isSubmitting} loadingText="Saving…">
          Save Legal Entity
        </Button>
      </div>
    </form>
  );
}

/** Billing › Legal Entities: the billing addresses that can be chosen on a proposal. */
export default function LegalEntitiesPage() {
  const toast = useToast();
  const [entities, setEntities] = useState([]);
  const [loading, setLoading] = useState(!IS_DEMO_MODE);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState(null); // { entity? } | null
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [fromProposal] = useState(() => Boolean(sessionStorage.getItem(UNSAVED_PROPOSAL_KEY)));

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (IS_DEMO_MODE) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      setEntities(await legalEntityService.list());
    } catch (err) {
      setError(getErrorMessage(err, { 403: 'Only Company Admins and Billing Managers can manage legal entities.' }, 'Could not load legal entities.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const confirmDelete = async () => {
    setDeleteBusy(true);
    setDeleteError('');
    try {
      await legalEntityService.remove(deleting.id);
      toast.success('Legal entity deleted');
      setDeleting(null);
      await refresh({ silent: true });
    } catch (err) {
      setDeleteError(getErrorMessage(err, {}, 'We couldn’t delete the legal entity.'));
    } finally {
      setDeleteBusy(false);
    }
  };

  const addButton = (
    <Button size="sm" icon={Plus} onClick={() => setEditor({})}>
      Add Legal Entity
    </Button>
  );

  let content;
  if (IS_DEMO_MODE) {
    content = <EmptyState icon={Scale} title="Not available in demo mode">Legal entities are stored on the server.</EmptyState>;
  } else if (loading) {
    content = (
      <div className="card flex items-center gap-3 p-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading legal entities…
      </div>
    );
  } else if (error) {
    content = (
      <Alert type="error" title="Legal entities unavailable" action={<Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => refresh()}>Try again</Button>}>
        {error}
      </Alert>
    );
  } else {
    content = (
      <section className="card p-6" aria-labelledby="legal-entities-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeader id="legal-entities-heading" icon={Scale} title="Legal entities & billing addresses" />
          {entities.length > 0 && addButton}
        </div>
        {entities.length === 0 ? (
          <div className="mt-5 flex flex-col items-center rounded-xl border border-dashed border-slate-200 px-6 py-10 text-center">
            <p className="text-sm font-semibold text-slate-900">No legal entity yet</p>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-slate-500">
              Add the legal entity that enters into your SOWs and invoices for them, with its billing address.
            </p>
            <div className="mt-5">{addButton}</div>
          </div>
        ) : (
          <ul className="mt-5 space-y-4">
            {entities.map((entity) => (
              <li key={entity.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900">{entity.legalName}</p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditor({ entity })}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDeleting(entity)} className="text-red-600 hover:bg-red-50 hover:text-red-700">
                      Delete
                    </Button>
                  </div>
                </div>
                <AddressCard address={entity.billingAddress} nameLabel="Legal Entity" />
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  return (
    <BookmarkPage section="Billing" title="Legal Entities" description="Legal entities and the billing addresses linked to them, used on proposals.">
      {fromProposal && (
        <Alert type="info" action={<Button as={Link} to="/proposal" size="sm" variant="secondary" icon={ArrowLeft}>Back to your proposal</Button>}>
          Your unsaved proposal has been kept. Return to it when you’re done here.
        </Alert>
      )}
      {content}

      {editor && (
        <Dialog title={editor.entity ? 'Edit Legal Entity' : 'Add Legal Entity'} description="Fields marked * are required." widthClassName="max-w-2xl" onClose={() => setEditor(null)}>
          <LegalEntityForm
            entity={editor.entity}
            onCancel={() => setEditor(null)}
            onSaved={async () => {
              setEditor(null);
              await refresh({ silent: true });
            }}
          />
        </Dialog>
      )}

      {deleting && (
        <Dialog title="Delete legal entity?" onClose={() => !deleteBusy && setDeleting(null)}>
          <div className="space-y-5">
            {deleteError && <Alert type="error">{deleteError}</Alert>}
            <p className="text-sm leading-relaxed text-slate-600">
              <span className="font-semibold text-slate-900">{deleting.legalName}</span> will be removed. Draft proposals that
              use it will need another billing entity; submitted proposals keep the billing address they were submitted with.
            </p>
            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setDeleting(null)} disabled={deleteBusy}>
                Cancel
              </Button>
              <Button variant="danger" icon={Trash2} loading={deleteBusy} loadingText="Deleting…" onClick={confirmDelete}>
                Delete
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </BookmarkPage>
  );
}
