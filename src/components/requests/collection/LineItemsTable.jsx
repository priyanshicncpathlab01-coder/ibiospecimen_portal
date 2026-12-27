import { cn } from '../../../utils/cn';
import { DATA_COLUMNS, PATIENT_COLUMNS, SPECIMEN_COLUMNS, formatAmount, formatQuantity } from '../../../utils/collectionLineItems';

const LINE_COLUMNS = [
  { key: 'lineItem', label: 'Line Item', className: 'w-24 text-center' },
  { key: 'productType', label: 'Product Type', className: 'min-w-[11rem]' },
  { key: 'description', label: 'Description', className: 'min-w-[16rem]' },
  { key: 'quantity', label: 'Quantity', className: 'w-28 text-right' },
  { key: 'unitPrice', label: 'Unit Price', className: 'w-36 text-right' },
  { key: 'lineTotal', label: 'Line Total', className: 'w-40 text-right' },
];

export const COLUMN_GROUPS = [
  { title: 'Request', columns: [{ key: 'requestId', label: 'Request ID', className: 'w-28' }] },
  {
    title: 'Patient Criteria',
    columns: PATIENT_COLUMNS.map((c) => ({
      ...c,
      className:
        c.key === 'additionalInfo'
          ? 'min-w-[16rem]'
          : c.key === 'primaryDisease' || c.key === 'uniquePatients'
            ? 'min-w-[12rem]'
            : 'min-w-[9rem]',
    })),
  },
  {
    title: 'Specimen Criteria',
    columns: SPECIMEN_COLUMNS.map((c) => ({ ...c, className: 'min-w-[10rem]' })),
  },
  {
    title: 'Data Criteria',
    columns: DATA_COLUMNS.map((c) => ({
      ...c,
      className: c.key === 'specimenAdditionalInfo' ? 'min-w-[16rem]' : 'min-w-[9rem]',
    })),
  },
  { title: 'Product Requirements', columns: LINE_COLUMNS },
];

const CELL = 'border-b border-slate-100 px-4 py-3 align-top text-slate-700';
// Cells that belong to the whole request (Request ID, Patient, Specimen and Data Criteria) span all its lines and its grand total row
const GROUP_CELL = cn(CELL, 'border-r border-r-slate-100 bg-slate-50/60');
const Dash = () => <span className="text-slate-400">-</span>;

/**
 * Read-only rows of one request: Request ID and Patient, Specimen and Data Criteria span its line items, followed by
 * the grand total. Rendered as a <tbody>, so several requests can share one <table> and its header (see
 * LineItemsTable). Requests saved before a section existed show "-" there.
 */
export function RequestLineItemRows({ requestNumber, lineItems }) {
  const lines = lineItems.lineItems ?? [];
  const patient = lineItems.patient;
  const specimen = lineItems.specimen;
  const data = lineItems.data;
  const span = lines.length + 1;
  return (
    <tbody className="bg-white">
      {lines.map((line, index) => (
        <tr key={line.lineItem}>
          {index === 0 && (
            <>
              <th
                scope="rowgroup"
                rowSpan={span}
                className={cn(GROUP_CELL, 'text-left font-semibold tabular-nums text-navy-800')}
              >
                {requestNumber}
              </th>
              {PATIENT_COLUMNS.map((column) => {
                const value = patient ? column.value(patient) : '';
                return (
                  <td
                    key={column.key}
                    rowSpan={span}
                    className={cn(GROUP_CELL, 'max-w-[16rem] break-words', column.cellClassName)}
                  >
                    {value || <Dash />}
                  </td>
                );
              })}
              {SPECIMEN_COLUMNS.map((column) => {
                const value = specimen ? column.value(specimen) : '';
                return (
                  <td key={column.key} rowSpan={span} className={cn(GROUP_CELL, 'max-w-[16rem] break-words')}>
                    {value || <Dash />}
                  </td>
                );
              })}
              {DATA_COLUMNS.map((column) => {
                const value = data ? column.value(data) : '';
                return (
                  <td
                    key={column.key}
                    rowSpan={span}
                    className={cn(GROUP_CELL, 'max-w-[16rem] break-words', column.cellClassName)}
                  >
                    {value || <Dash />}
                  </td>
                );
              })}
            </>
          )}
          <td className={cn(CELL, 'text-center tabular-nums')}>{line.lineItem}</td>
          <td className={cn(CELL, 'break-words font-medium text-slate-900')}>{line.productType}</td>
          <td className={cn(CELL, 'max-w-[28rem] whitespace-pre-line break-words')}>{line.description || <Dash />}</td>
          {/* "-" until a supplier quotes them in a proposal */}
          <td className={cn(CELL, 'text-right tabular-nums')}>{formatQuantity(line.quantity) || <Dash />}</td>
          <td className={cn(CELL, 'text-right tabular-nums')}>{formatAmount(line.unitPrice) || <Dash />}</td>
          <td className={cn(CELL, 'text-right font-medium tabular-nums text-slate-900')}>{formatAmount(line.lineTotal) || <Dash />}</td>
        </tr>
      ))}
      <tr>
        <td
          colSpan={LINE_COLUMNS.length - 1}
          className="border-b-2 border-slate-200 bg-slate-50 px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500"
        >
          Grand Total
        </td>
        <td className="border-b-2 border-slate-200 bg-slate-50 px-4 py-2.5 text-right font-bold tabular-nums text-navy-900">
          {formatAmount(lineItems.grandTotal) || <Dash />}
        </td>
      </tr>
    </tbody>
  );
}

/**
 * Read-only table of saved Collection Requirements, grouped by Request ID: Patient, Specimen and Data Criteria and
 * product line items.
 * `requests` is [{ id, requestNumber, collectionLineItems }]. Scrolls sideways on small screens. Nothing in it can be
 * edited.
 */
export default function LineItemsTable({ requests, label = 'Saved collection requirements', className }) {
  return (
    <div className={cn('overflow-x-auto', className)} tabIndex={0} role="region" aria-label={label}>
      <table className="w-full min-w-[270rem] border-separate border-spacing-0 text-left text-sm">
        <thead className="text-xs font-semibold text-slate-600">
          <tr>
            {COLUMN_GROUPS.map((group) => (
              <th
                key={group.title}
                scope="colgroup"
                colSpan={group.columns.length}
                className="border-b border-r border-slate-200 bg-navy-50 px-4 py-2 text-[11px] uppercase tracking-[0.12em] text-navy-800 last:border-r-0"
              >
                {group.title}
              </th>
            ))}
          </tr>
          <tr>
            {COLUMN_GROUPS.flatMap((group) =>
              group.columns.map((column, ci) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    'border-b border-slate-200 bg-slate-50 px-4 py-3 align-bottom',
                    ci === group.columns.length - 1 && group.title !== 'Product Requirements' && 'border-r',
                    column.className,
                  )}
                >
                  {column.label}
                </th>
              )),
            )}
          </tr>
        </thead>
        {requests.map((request) => (
          <RequestLineItemRows
            key={request.id}
            requestNumber={request.requestNumber}
            lineItems={request.collectionLineItems}
          />
        ))}
      </table>
    </div>
  );
}
