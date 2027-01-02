/**
 * The Excel file of the Compliance page: made here with one row per truck or driver, filled in
 * by a person, and read back. A hidden first column carries our id, so nothing is matched by
 * name. Dates are written as text (31-12-2027), so Excel cannot swap the day and the month.
 */
import { istDayString } from '@/utils/dateUtils';
import { DOC_COLS, formatDocumentExpiry } from '../Profile/vehicleDashboardLogic';

const ID = 'ID (do not change)';

/** `field` = the name the server uses. A column without one is only for the reader. */
export const SHEETS = {
  vehicles: {
    fileName: 'truck-paper-dates.xlsx',
    noun: 'truck',
    columns: [
      { label: 'Truck', read: (row) => row.registrationNumber },
      ...DOC_COLS.map(({ key, label }) => ({
        field: key,
        label: `${label} valid till`,
        isDate: true,
        read: (row) => row.documents?.[key]?.expiryDate,
      })),
    ],
    idOf: (row) => row._id,
  },
  drivers: {
    fileName: 'driver-licences.xlsx',
    noun: 'driver',
    columns: [
      { label: 'Driver', read: (row) => row.name },
      {
        label: 'Number on file ends in',
        read: (row) => row.documents?.DRIVER_LICENSE?.numberEnding,
      },
      { field: 'licenseNumber', label: 'Licence number', read: () => '' },
      { field: 'dateOfBirth', label: 'Date of birth', isDate: true, read: () => '' },
      {
        field: 'licenseExpiryDate',
        label: 'Licence valid till (transport)',
        isDate: true,
        read: (row) => row.documents?.DRIVER_LICENSE?.expiryDate,
      },
    ],
    idOf: (row) => row.id,
  },
};

const typedDay = (value) => (value ? istDayString(value).split('-').reverse().join('-') : '');
const textCell = (value) => ({ t: 's', v: String(value ?? ''), z: '@' });

/** @returns {Promise<object>} the workbook, for XLSX.writeFile */
export async function buildWorkbook(kind, rows) {
  const XLSX = await import('xlsx');
  const { columns, idOf } = SHEETS[kind];
  const sheet = XLSX.utils.aoa_to_sheet([
    [ID, ...columns.map((column) => column.label)],
    ...rows.map((row) => [
      textCell(idOf(row)),
      ...columns.map(({ isDate, read }) => textCell(isDate ? typedDay(read(row)) : read(row))),
    ]),
  ]);
  sheet['!cols'] = [
    { hidden: true },
    ...columns.map(({ label }) => ({ wch: Math.max(label.length + 2, 16) })),
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Compliance');
  return workbook;
}

export async function downloadWorkbook(kind, rows) {
  const XLSX = await import('xlsx');
  XLSX.writeFile(await buildWorkbook(kind, rows), SHEETS[kind].fileName);
}

/** A cell a person typed a date in may hold Excel's own day number. */
const cellText = (value, isDate, XLSX) => {
  if (isDate && typeof value === 'number') {
    const parts = XLSX.SSF.parse_date_code(value);
    if (!parts) return String(value);
    return [parts.y, parts.m, parts.d].map((n) => String(n).padStart(2, '0')).join('-');
  }
  return String(value ?? '').trim();
};

/**
 * The filled file as rows for the server. Rows with nothing in them are left out.
 * @throws {Error} with a message for the person, when it is not the file made on this page
 */
export async function readWorkbook(kind, buffer) {
  const XLSX = await import('xlsx');
  const { columns, noun } = SHEETS[kind];
  const workbook = XLSX.read(buffer, { type: 'array' });
  const [header = [], ...body] = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {
    header: 1,
    defval: '',
    raw: true,
  });
  const labels = header.map((label) => String(label).trim());
  const places = columns
    .map((column) => ({ ...column, at: labels.indexOf(column.label) }))
    .filter((column) => column.at >= 0);
  const fields = places.filter((column) => column.field);
  const idAt = labels.indexOf(ID);
  if (idAt < 0 || !fields.length)
    throw new Error(
      'This is not the file from this page. Download it in step 1 and fill that one.',
    );

  const rows = body.flatMap((cells) => {
    const values = fields.map(({ field, at, isDate }) => [
      field,
      cellText(cells[at], isDate, XLSX),
    ]);
    if (!values.some(([, value]) => value)) return [];
    const name = places.find((column) => column.label === columns[0].label);
    return [
      {
        id: cellText(cells[idAt]),
        name: name ? cellText(cells[name.at]) : '',
        ...Object.fromEntries(values),
      },
    ];
  });
  if (!rows.length) throw new Error(`No ${noun} in this file has anything filled in.`);
  return rows;
}

const FIELD_LABELS = Object.fromEntries(
  Object.values(SHEETS).flatMap(({ columns }) =>
    columns.filter((column) => column.field).map((column) => [column.field, column]),
  ),
);

/** "Insurance valid till: 12 Jan 2026 → 12 Jan 2027" */
export const changeText = ({ field, from, to }) => {
  const { label = field, isDate } = FIELD_LABELS[field] || {};
  const show = (value) => (isDate ? formatDocumentExpiry(value) : value) || 'empty';
  return `${label}: ${show(from)} → ${show(to)}`;
};
