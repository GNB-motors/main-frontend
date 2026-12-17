import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MoneyOutBlock from './MoneyOutBlock';

describe('MoneyOutBlock', () => {
  it('sends the pending expenses tile to the bill approvals page', () => {
    render(
      <MemoryRouter>
        <MoneyOutBlock money={{ dieselBillInr: 1000, tollInr: 200, expensePendingCount: 3 }} />
      </MemoryRouter>,
    );
    // /approvals has no expenses tab, so that link opened the WhatsApp bills.
    expect(screen.getByRole('link', { name: /expenses pending/ })).toHaveAttribute(
      'href',
      '/erp/bill-approvals',
    );
  });
});
