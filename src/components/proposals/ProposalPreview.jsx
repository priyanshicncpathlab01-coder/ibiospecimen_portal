import AddressCard from './AddressCard';
import { labelFor } from '../../utils/constants';
import { PROPOSAL_TYPES, QUESTIONS, TURNAROUND_UNITS, formatBytes, formatMoney } from '../../utils/proposals';

const NONE = <span className="font-normal text-slate-400">Not provided</span>;
const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);

function Section({ title, children }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Row({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line break-words text-sm font-medium text-slate-900">{children || NONE}</dd>
    </div>
  );
}

/**
 * Read-only proposal, used for "Preview Proposal" (from the form's current values) and for a submitted proposal.
 * `view` = { proposalType, taxCategoryName, requestLabel, currency, lineItems: [{ title, description, quantity,
 * basePrice, netPrice, netSubtotal }], netSubtotal, shipping, freeShipping, tax, discountPercent, total, feePercent,
 * fee, payout, message, shippingAddress, billingAddress, shipsToClient, turnaroundMin, turnaroundMax, turnaroundUnit,
 * noExpiration, expirationDate, questionnaire, attachments }.
 */
export default function ProposalPreview({ view }) {
  const money = (v) => formatMoney(v, view.currency);
  const type = PROPOSAL_TYPES.find((t) => t.value === view.proposalType);
  const q = view.questionnaire ?? {};

  return (
    <div className="space-y-6">
      <Section title="Proposal details">
        <dl className="grid gap-4 sm:grid-cols-3">
          <Row label="Proposal type">{type && `${type.label} (${type.hint})`}</Row>
          <Row label="Tax category">{view.taxCategoryName}</Row>
          <Row label="Company request">{view.requestLabel}</Row>
        </dl>
      </Section>

      <Section title="Pricing">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2 pr-3 font-semibold">#</th>
                <th className="py-2 pr-3 font-semibold">Line item</th>
                <th className="py-2 pr-3 text-right font-semibold">Quantity</th>
                <th className="py-2 pr-3 text-right font-semibold">Base price</th>
                <th className="py-2 pr-3 text-right font-semibold">Net price</th>
                <th className="py-2 text-right font-semibold">Net subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {view.lineItems.map((line, i) => (
                <tr key={i} className="align-top">
                  <td className="py-3 pr-3 text-slate-500">{i + 1}</td>
                  <td className="py-3 pr-3">
                    <p className="font-medium text-slate-900">{line.title || NONE}</p>
                    {line.description && <p className="mt-0.5 whitespace-pre-line text-slate-600">{line.description}</p>}
                  </td>
                  <td className="py-3 pr-3 text-right tabular-nums">{line.quantity || '—'}</td>
                  <td className="py-3 pr-3 text-right tabular-nums">{line.basePrice === '' || line.basePrice == null ? '—' : money(line.basePrice)}</td>
                  <td className="py-3 pr-3 text-right tabular-nums">{money(line.netPrice)}</td>
                  <td className="py-3 text-right font-semibold tabular-nums">{money(line.netSubtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="ml-auto mt-4 max-w-sm space-y-1.5 text-sm">
          {[
            ['Net subtotal', money(view.netSubtotal)],
            ['Included discount', `${view.discountPercent || 0}% (included in net prices)`],
            ['Shipping & handling', view.freeShipping ? 'Free shipping' : money(view.shipping)],
            ['Tax amount', money(view.tax)],
          ].map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-slate-500">{label}</dt>
              <dd className="tabular-nums text-slate-900">{value}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 border-t border-slate-200 pt-2 text-base font-semibold">
            <dt>Total proposal amount</dt>
            <dd className="tabular-nums">{money(view.total)}</dd>
          </div>
          <div className="flex justify-between gap-4 pt-1 text-xs text-slate-500">
            <dt>Supplier transaction fee ({view.feePercent}%, paid by supplier)</dt>
            <dd className="tabular-nums">− {money(view.fee)}</dd>
          </div>
          <div className="flex justify-between gap-4 text-xs text-slate-500">
            <dt>Estimated supplier payout</dt>
            <dd className="tabular-nums">{money(view.payout)}</dd>
          </div>
        </dl>
      </Section>

      <Section title="Description">
        <p className="whitespace-pre-line break-words text-sm text-slate-800">{view.message || NONE}</p>
      </Section>

      <Section title="Supplemental files">
        {view.attachments?.length ? (
          <ul className="space-y-1 text-sm">
            {view.attachments.map((f) => (
              <li key={f.id} className="text-slate-800">
                {f.fileName} <span className="text-slate-500">· {formatBytes(f.sizeBytes)}</span>
                {f.icfTemplate && <span className="ml-2 rounded-full bg-navy-50 px-2 py-0.5 text-xs font-semibold text-navy-700">ICF template</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-400">No files attached</p>
        )}
      </Section>

      <Section title="Addresses & shipment">
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">Supplier shipping address</p>
            {view.shippingAddress ? <AddressCard address={view.shippingAddress} /> : <p className="text-sm text-slate-400">Not chosen</p>}
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">Billing legal entity</p>
            {view.billingAddress ? <AddressCard address={view.billingAddress} nameLabel="Legal Entity" /> : <p className="text-sm text-slate-400">Not chosen</p>}
          </div>
        </div>
        <dl className="mt-4">
          <Row label="This SOW involves a shipment to the client">
            {view.shipsToClient === 'YES' ? 'Yes' : view.shipsToClient === 'NO' ? 'No' : ''}
          </Row>
        </dl>
      </Section>

      <Section title="Turnaround & expiration">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Row label="Turnaround time">
            {view.turnaroundMin !== '' && view.turnaroundMax !== '' && view.turnaroundUnit
              ? `${view.turnaroundMin} – ${view.turnaroundMax} ${labelFor(TURNAROUND_UNITS, view.turnaroundUnit)}`
              : ''}
          </Row>
          <Row label="Expiration date">{view.noExpiration ? 'This proposal does not expire' : view.expirationDate}</Row>
        </dl>
      </Section>

      <Section title="Human Biological Samples Questionnaire">
        <dl className="space-y-4">
          {QUESTIONS.map((question, i) => {
            const picked = asList(q[question.name]);
            const labels = question.options.filter((o) => picked.includes(o.value)).map((o) => o.label);
            const other = question.otherField ? q[question.otherField] : '';
            return (
              <Row key={question.name} label={`${i + 1}. ${question.title}`}>
                {[labels.join('; '), other && `Other: ${other}`, question.name === 'usageRestricted' && q.restrictionsOfUse && `Restrictions of use: ${q.restrictionsOfUse}`]
                  .filter(Boolean)
                  .join('\n')}
              </Row>
            );
          })}
        </dl>
      </Section>
    </div>
  );
}
