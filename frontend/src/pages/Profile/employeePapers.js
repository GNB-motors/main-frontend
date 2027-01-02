/** The papers of an employee, for the Employees tab. Same states and words as vehicle papers. */
export const EMPLOYEE_PAPERS = [
  { key: 'DRIVER_LICENSE', label: 'Licence', fullLabel: 'Driving licence' },
  { key: 'AADHAAR', label: 'Aadhaar', fullLabel: 'Aadhaar card' },
  { key: 'PAN', label: 'PAN', fullLabel: 'PAN card' },
];

const LICENCE = 'DRIVER_LICENSE';

const paperOf = (employee, key) => {
  const paper = employee.documents?.[key];
  // Only a driver must have a licence. A licence somebody else has is still shown.
  if (key === LICENCE && employee.role && employee.role !== 'DRIVER' && !paper?.uploaded) {
    if (!paper?.expiryDate) return { uploaded: false, notNeeded: 'Not a driver' };
  }
  return {
    ...paper,
    uploaded: Boolean(paper?.uploaded),
    noExpiry: key !== LICENCE,
    isRejected: ['FAILED', 'ERROR'].includes(paper?.ocrStatus),
  };
};

export const toEmployeeRow = (employee) => ({
  ...employee,
  name: employee.name || 'Name not recorded',
  documents: Object.fromEntries(EMPLOYEE_PAPERS.map(({ key }) => [key, paperOf(employee, key)])),
});

export const searchEmployees = (rows, text) => {
  const term = text.trim().toLowerCase();
  return term ? rows.filter((row) => row.name.toLowerCase().includes(term)) : rows;
};
