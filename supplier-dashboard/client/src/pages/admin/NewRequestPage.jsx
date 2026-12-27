import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import RequestForm from '../../components/RequestForm';
import { useToast } from '../../context/ToastContext';
import { emptyRequest } from '../../utils/constants';
import { toPayload } from '../../utils/validation';

export default function NewRequestPage() {
  const toast = useToast();
  const [serverErrors, setServerErrors] = useState({});
  const [last, setLast] = useState(null);
  const [formKey, setFormKey] = useState(0);

  const submit = async (row) => {
    try {
      setServerErrors({});
      const res = await api.createRequest(toPayload(row));
      toast.success(res.message);
      setLast(res.request);
      setFormKey((k) => k + 1); // fresh, empty form for the next request
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    } catch (err) {
      setServerErrors(err.fieldErrors);
      toast.error(err.message);
      return false;
    }
  };

  return (
    <div className="page page-narrow">
      <div className="page-header">
        <div>
          <h1>Single Request</h1>
          <p className="muted">
            Add one sourcing request. Need to add many? Use <Link to="/admin/upload">Upload Requests</Link>.
          </p>
        </div>
      </div>

      {last && (
        <div className="alert alert-success" role="status">
          <div>
            <strong>
              Request {last.requestId} was published. Suppliers can see it now.
            </strong>
            <p className="small">
              <Link to={`/admin/requests/${last.requestId}`}>Open it</Link> or fill in the form below to add another.
            </p>
          </div>
          <button className="alert-close" onClick={() => setLast(null)} aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}

      <RequestForm
        key={formKey}
        initial={emptyRequest()}
        isCreate
        submitLabel="Publish Request"
        submittingLabel="Publishing…"
        onSubmit={submit}
        serverErrors={serverErrors}
      />
    </div>
  );
}
