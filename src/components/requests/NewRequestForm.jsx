import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Send } from 'lucide-react';
import Alert from '../Alert';
import Button from '../Button';
import Input from '../Input';
import Select from '../Select';
import Textarea from '../Textarea';
import { requestService } from '../../services/requestService';
import { getErrorMessage, getFieldErrors } from '../../services/errors';
import { useToast } from '../../hooks/useToast';
import { SPECIMEN_TYPES } from '../../utils/constants';
import { formatPrice, totalPrice } from '../../utils/requests';

/** Form inside the "New request" dialog. Calls `onCreated` with the saved request. */
export default function NewRequestForm({ onCreated, onCancel }) {
  const toast = useToast();
  const [formError, setFormError] = useState('');
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    mode: 'onTouched',
    defaultValues: { specimenType: '', specimenTypeOther: '', quantity: '', unitPrice: '', notes: '' },
  });
  const isOther = watch('specimenType') === 'OTHER';
  const quantity = watch('quantity');
  const unitPrice = watch('unitPrice');
  // Live estimate so users see what quantity × price comes to before they send
  const estimate =
    !errors.quantity && !errors.unitPrice && Number(quantity) > 0 && unitPrice !== '' ? totalPrice(quantity, unitPrice) : null;

  const onSubmit = async (values) => {
    setFormError('');
    try {
      const created = await requestService.createRequest({
        specimenType: values.specimenType,
        specimenTypeOther: isOther ? values.specimenTypeOther.trim() : null,
        quantity: Number(values.quantity),
        unitPrice: values.unitPrice === '' ? null : Number(values.unitPrice),
        notes: values.notes.trim() || null,
      });
      toast.success('Request sent', `${created.requestNumber} has been submitted. We'll review it soon.`);
      onCreated(created);
    } catch (error) {
      getFieldErrors(error).forEach(({ field, message }, index) => {
        setError(field, { type: 'server', message }, { shouldFocus: index === 0 });
      });
      setFormError(getErrorMessage(error, {}, 'We couldn’t send your request. Please try again.'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {formError && <Alert type="error">{formError}</Alert>}

      <Select
        label="What do you need?"
        required
        placeholder="Choose a specimen or tissue type"
        options={SPECIMEN_TYPES}
        error={errors.specimenType?.message}
        {...register('specimenType', { required: 'Please choose a specimen or tissue type' })}
      />

      {isOther && (
        <Input
          label="Describe the specimen"
          required
          placeholder="e.g. Cerebrospinal fluid"
          error={errors.specimenTypeOther?.message}
          {...register('specimenTypeOther', {
            validate: (v) => (isOther && !v.trim() ? 'Please describe the specimen type' : true),
            maxLength: { value: 120, message: 'Keep this under 120 characters' },
          })}
        />
      )}

      <Input
        label="How many?"
        required
        type="number"
        inputMode="numeric"
        min={1}
        max={100000}
        placeholder="e.g. 50"
        hint="Number of samples you need."
        error={errors.quantity?.message}
        {...register('quantity', {
          required: 'Please enter a quantity',
          validate: (v) => {
            const n = Number(v);
            if (!Number.isInteger(n)) return 'Enter a whole number';
            if (n < 1) return 'Quantity must be at least 1';
            if (n > 100000) return 'Quantity can’t be more than 100,000';
            return true;
          },
        })}
      />

      <Input
        label="Unit price (USD)"
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        placeholder="e.g. 12.50"
        hint={
          estimate !== null
            ? `Optional. Estimated total: ${formatPrice(estimate)} (${quantity} × ${formatPrice(unitPrice)})`
            : 'Optional. The price you expect to pay for one sample.'
        }
        error={errors.unitPrice?.message}
        {...register('unitPrice', {
          validate: (v) => {
            if (v === '') return true;
            const n = Number(v);
            if (!Number.isFinite(n)) return 'Enter a valid price';
            if (n < 0) return 'Unit price can’t be negative';
            if (!/^\d+(\.\d{1,2})?$/.test(String(v).trim())) return 'Enter a price with up to 2 decimal places';
            if (n >= 1e10) return 'Enter a realistic price';
            return true;
          },
        })}
      />

      <Textarea
  label="Anything else we should know?"
  rows={3}
  maxLength={2000}
  placeholder="Optional: diagnosis, donor criteria, storage needs, deadline…"
  error={errors.notes?.message}
  {...register('notes', { maxLength: { value: 2000, message: 'Keep notes under 2000 characters' } })}
/>

      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" icon={Send} loading={isSubmitting} loadingText="Sending…">
          Send request
        </Button>
      </div>
    </form>
  );
}
