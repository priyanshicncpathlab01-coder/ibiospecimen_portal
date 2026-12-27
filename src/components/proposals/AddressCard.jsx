import { findCountry } from '../../utils/countries';

const NOT_RECORDED = <span className="font-normal text-slate-400">Not recorded</span>;

/** Structured view of a chosen address (company or legal entity name, street, city, state, postal code, country). */
export default function AddressCard({ address, nameLabel = 'Company Name' }) {
  if (!address) return null;
  const country = address.country ? `${findCountry(address.country)?.name ?? address.country} (${address.country})` : null;
  const rows = [
    [nameLabel, address.name],
    ['Address', address.street],
    ['City', address.city],
    ['State', address.state],
    ['Postal Code', address.postalCode],
    ['Country', country],
  ];
  return (
    <dl className="grid gap-x-6 gap-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-sm sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className={label === 'Address' ? 'sm:col-span-2' : undefined}>
          <dt className="text-xs text-slate-500">{label}</dt>
          <dd className="mt-0.5 whitespace-pre-line break-words font-medium text-slate-900">{value || NOT_RECORDED}</dd>
        </div>
      ))}
    </dl>
  );
}
