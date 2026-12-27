/** The papers of an employee, for the Employees tab. Same states and words as vehicle papers. */
export const EMPLOYEE_PAPERS = [
  { key: 'DRIVER_LICENSE', label: 'Licence', fullLabel: 'Driving licence' },
  { key: 'AADHAAR', label: 'Aadhaar', fullLabel: 'Aadhaar card' },
  { key: 'PAN', label: 'PAN', fullLabel: 'PAN card' },
];

const MISSING = { uploaded: false };

export const toEmployeeRow = (employee) => ({
  ...employee,
  name: employee.name || 'Name not recorded',
  documents: Object.fromEntries(
    EMPLOYEE_PAPERS.map(({ key }) => {
      const paper = employee.documents?.[key];
      if (!paper?.uploaded) return [key, MISSING];
      return [key, { ...paper, isRejected: ['FAILED', 'ERROR'].includes(paper.ocrStatus) }];
    }),
  ),
});

export const searchEmployees = (rows, text) => {
  const term = text.trim().toLowerCase();
  return term ? rows.filter((row) => row.name.toLowerCase().includes(term)) : rows;
};
