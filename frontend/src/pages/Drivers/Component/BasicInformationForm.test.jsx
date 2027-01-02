import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import BasicInformationForm from './BasicInformationForm';

vi.mock('../../../contexts/BranchContext', () => ({ useActiveBranch: () => ({ branchId: null }) }));
vi.mock('./AssignedVehicleField.jsx', () => ({ default: () => null }));

it('marks new employee credentials as separate from the signed-in owner login', () => {
  render(<BasicInformationForm onSubmit={() => {}} />);
  const email = screen.getByRole('textbox', { name: 'Email', exact: true });
  expect(email.closest('form')).toHaveAttribute('autocomplete', 'off');
  expect(email).toHaveAttribute('autocomplete', 'off');
  expect(email).toHaveValue('');
  expect(screen.getByLabelText('Password', { exact: true })).toHaveAttribute(
    'autocomplete',
    'new-password',
  );
  expect(screen.getByLabelText('Password', { exact: true })).toHaveValue('');
});

it('asks for the licence of a driver, and of nobody else', () => {
  const roles = [
    { _id: 'r1', name: 'Driver', baseRole: 'DRIVER' },
    { _id: 'r2', name: 'Manager', baseRole: 'MANAGER' },
  ];
  const form = (enterpriseRoleId, props) => (
    <BasicInformationForm
      key={enterpriseRoleId}
      roles={roles}
      initialData={{ enterpriseRoleId, licenseNumber: 'XX0020200000001' }}
      onSubmit={() => {}}
      {...props}
    />
  );
  const { rerender } = render(form('r1'));
  expect(screen.getByLabelText('Licence number')).toHaveValue('XX0020200000001');
  expect(screen.getByLabelText('Date of birth')).toHaveAttribute('type', 'date');
  rerender(form('r1', { showLicence: false }));
  expect(screen.queryByLabelText('Licence number')).toBeNull();
  rerender(form('r2'));
  expect(screen.queryByLabelText('Licence number')).toBeNull();
});
