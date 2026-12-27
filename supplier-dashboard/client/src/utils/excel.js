// SheetJS is loaded only when needed, keeping the first page load small.
const loadXLSX = () => import('xlsx');
import { SPECIMEN_TYPES, PRIORITIES, CLINICAL_DATA_OPTIONS, YES_NO, MAX_BULK_ROWS } from './constants';
import { todayISO } from './format';

export const TEMPLATE_COLUMNS = [
  { key: 'specimenType', header: 'Specimen Type', width: 18 },
  { key: 'disease', header: 'Disease', width: 28 },
  { key: 'quantity', header: 'Quantity', width: 10 },
  { key: 'paired', header: 'Paired (Yes/No)', width: 16 },
  { key: 'clinicalData', header: 'Clinical Data', width: 38 },
  { key: 'deadline', header: 'Deadline (YYYY-MM-DD)', width: 22 },
  { key: 'priority', header: 'Priority', width: 11 },
  { key: 'notes', header: 'Notes', width: 44 },
];

// Header names people commonly use, squashed to lowercase letters/numbers only.
const HEADER_ALIASES = {
  specimenType: ['specimentype', 'specimen', 'sampletype', 'type'],
  disease: ['disease', 'diagnosis', 'indication', 'condition'],
  quantity: ['quantity', 'qty', 'numberofsamples', 'count', 'samples'],
  paired: ['paired', 'pairedyesno', 'pairedsamples', 'pair'],
  clinicalData: ['clinicaldata', 'clinicalinfo', 'clinicalinformation', 'clinical'],
  deadline: ['deadline', 'deadlineyyyymmdd', 'duedate', 'requiredby', 'date'],
  priority: ['priority', 'urgency'],
  notes: ['notes', 'note', 'comments', 'comment', 'remarks'],
};

const squash = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const pad = (n) => String(n).padStart(2, '0');

/** Rows covered by the autofilter in the template (header + blank rows to fill in). */
const TEMPLATE_FILTER_ROWS = MAX_BULK_ROWS + 1;

// ---------------------------------------------------------------------------
// Template download
// ---------------------------------------------------------------------------
export async function downloadTemplate() {
  const XLSX = await loadXLSX();
  const inThirtyDays = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  })();

  const example = {
    specimenType: 'FFPE Block',
    disease: 'Breast Cancer (HER2+)',
    quantity: 10,
    paired: 'Yes',
    clinicalData: 'Path report, Age, Gender',
    deadline: inThirtyDays,
    priority: 'High',
    notes: 'Tumour content above 50% preferred',
  };

  const ws = XLSX.utils.aoa_to_sheet([
    TEMPLATE_COLUMNS.map((c) => c.header),
    TEMPLATE_COLUMNS.map((c) => example[c.key]),
  ]);
  ws['!cols'] = TEMPLATE_COLUMNS.map((c) => ({ wch: c.width }));

  // Autofilter across ALL columns and the blank rows below, so new rows are included too.
  const lastCol = XLSX.utils.encode_col(TEMPLATE_COLUMNS.length - 1);
  const filterRef = `A1:${lastCol}${TEMPLATE_FILTER_ROWS}`;
  ws['!autofilter'] = { ref: filterRef };
  ws['!ref'] = filterRef;

  // Second sheet: the allowed values + short instructions
  const lists = [
    ['Specimen Type', SPECIMEN_TYPES],
    ['Paired (Yes/No)', YES_NO],
    ['Clinical Data', CLINICAL_DATA_OPTIONS],
    ['Priority', PRIORITIES],
  ];
  const tips = [
    'How to fill in the Requests sheet',
    '1. One request per row. Delete the example row before uploading (or keep it if it is a real request).',
    '2. Required columns: Specimen Type, Disease, Quantity.',
    '3. Specimen Type, Paired and Priority must match a value from this sheet exactly.',
    '4. Clinical Data: you can list several values separated by commas, e.g. "Path report, Age".',
    '5. Quantity: a whole number, 1 or more.',
    '6. Deadline: a normal Excel date or YYYY-MM-DD (e.g. 2026-12-31). Leave blank if there is no deadline.',
    '7. Priority: leave blank for Medium.',
    `8. Up to ${MAX_BULK_ROWS} rows per upload.`,
  ];
  const height = Math.max(...lists.map(([, v]) => v.length + 1), tips.length);
  const aoa = Array.from({ length: height }, (_, r) => [
    ...lists.map(([h, v]) => (r === 0 ? h : v[r - 1] ?? '')),
    '',
    tips[r] ?? '',
  ]);
  const ws2 = XLSX.utils.aoa_to_sheet(aoa);
  ws2['!cols'] = [{ wch: 18 }, { wch: 16 }, { wch: 22 }, { wch: 10 }, { wch: 3 }, { wch: 95 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Requests');
  XLSX.utils.book_append_sheet(wb, ws2, 'Allowed Values');
  XLSX.writeFile(wb, 'iBioSpecimen_Request_Template.xlsx');
}

// ---------------------------------------------------------------------------
// Upload / parse
// ---------------------------------------------------------------------------

/** Excel serial number -> YYYY-MM-DD, using SheetJS's calendar maths (no time zone involved). */
function serialToYMD(XLSX, serial, date1904) {
  const p = XLSX.SSF.parse_date_code(serial, { date1904 });
  if (!p || !p.y) return String(serial);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

/** Accepts YYYY-MM-DD, YYYY/MM/DD, DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY. Anything else is kept as-is (and shown as an error). */
function normaliseDateText(text) {
  const s = text.trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  return s;
}

function toDeadline(XLSX, v, date1904) {
  if (v === '' || v == null) return '';
  if (typeof v === 'number') return serialToYMD(XLSX, v, date1904);
  if (v instanceof Date) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  return normaliseDateText(String(v));
}

function matchOption(v, options) {
  const key = squash(v);
  return options.find((o) => squash(o) === key);
}

function toOption(v, options, fallback) {
  const s = String(v ?? '').trim();
  if (!s) return fallback;
  return matchOption(s, options) || s; // unknown values are kept so the user sees them in red
}

function toPaired(v) {
  if (v === true) return 'Yes';
  if (v === false) return 'No';
  const s = String(v ?? '').trim().toLowerCase();
  if (!s) return 'No';
  if (['yes', 'y', 'true', '1'].includes(s)) return 'Yes';
  if (['no', 'n', 'false', '0'].includes(s)) return 'No';
  return String(v).trim();
}

function toClinical(v) {
  const parts = String(v ?? '')
    .split(/[,;|\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out = [];
  for (const p of parts) {
    const val = matchOption(p, CLINICAL_DATA_OPTIONS) || p;
    if (!out.includes(val)) out.push(val);
  }
  return out;
}

const isEmptyCell = (c) => c === undefined || c === null || String(c).trim() === '';

/**
 * Reads an .xlsx/.xls/.csv file and returns { rows, warnings }.
 * Throws an Error with a plain-language message if the file can't be used.
 */
export async function parseRequestFile(file) {
  if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
    throw new Error('Please choose an Excel file (.xlsx) or a CSV file (.csv).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('This file is larger than 10 MB. Please split it into smaller files.');
  }

  const XLSX = await loadXLSX();
  const isCsv = /\.csv$/i.test(file.name);
  let wb;
  try {
    const data = await file.arrayBuffer();
    // For CSV keep text exactly as typed, so "05/06/2026" isn't guessed as a US date.
    wb = XLSX.read(data, { type: 'array', raw: isCsv, cellDates: false });
  } catch {
    throw new Error('We could not read this file. Is it a real Excel or CSV file?');
  }

  const sheetName = wb.SheetNames.find((n) => squash(n) === 'requests') || wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error('This file has no sheets.');
  const date1904 = !!wb.Workbook?.WBProps?.date1904;

  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });
  const headerIdx = aoa.findIndex((r) => r.some((c) => !isEmptyCell(c)));
  if (headerIdx === -1) throw new Error('This file is empty.');

  // Map each column to a field by its header name
  const headers = aoa[headerIdx];
  const colToKey = {};
  const unknownHeaders = [];
  headers.forEach((h, i) => {
    if (isEmptyCell(h)) return;
    const s = squash(h);
    const key = Object.keys(HEADER_ALIASES).find((k) => HEADER_ALIASES[k].includes(s));
    if (key && !Object.values(colToKey).includes(key)) colToKey[i] = key;
    else if (!key) unknownHeaders.push(String(h).trim());
  });

  const found = Object.values(colToKey);
  if (!found.length) {
    throw new Error('We could not find the expected column headings. Please use the "Download Excel Template" file.');
  }

  const warnings = [];
  const missing = ['specimenType', 'disease', 'quantity'].filter((k) => !found.includes(k));
  if (missing.length) {
    const names = missing.map((k) => TEMPLATE_COLUMNS.find((c) => c.key === k).header);
    warnings.push(`The file has no "${names.join('", "')}" column. Those cells will need to be filled in below.`);
  }
  if (unknownHeaders.length) {
    warnings.push(`These columns were ignored: ${unknownHeaders.join(', ')}.`);
  }

  const rows = [];
  for (const r of aoa.slice(headerIdx + 1)) {
    if (r.every(isEmptyCell)) continue; // ignore fully empty rows
    const raw = {};
    Object.entries(colToKey).forEach(([i, key]) => {
      raw[key] = r[i];
    });
    rows.push({
      specimenType: toOption(raw.specimenType, SPECIMEN_TYPES, ''),
      disease: String(raw.disease ?? '').trim(),
      quantity: isEmptyCell(raw.quantity) ? '' : String(raw.quantity).trim(),
      paired: toPaired(raw.paired),
      clinicalData: toClinical(raw.clinicalData),
      deadline: toDeadline(XLSX, raw.deadline, date1904),
      priority: toOption(raw.priority, PRIORITIES, 'Medium'),
      notes: String(raw.notes ?? '').trim(),
    });
  }

  if (!rows.length) throw new Error('The file has headings but no request rows.');
  return { rows, warnings, sheetName, today: todayISO() };
}
