import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import IdlingCoverage from './IdlingCoverage';

const TOTALS = {
  hours: 0,
  allIdleHours: 0.52,
  unpricedHours: 0,
  shortHours: 0.52,
  shortEvents: 6,
  shortRupees: 145,
  ignitionHours: 10.3,
  potentialRupees: 871,
};
const KEY_ON = {
  trucks: [
    {
      registrationNumber: 'WB01ZZ0001',
      hours: 3,
      rupees: 240,
      longStops: 1,
      longHours: 0.5,
      shortStops: 20,
      shortHours: 2.5,
    },
  ],
};
const MEASURED = {
  trucks: 14,
  engineTrucks: 2,
  keyOnTrucks: 10,
  notMeasured: [
    { registrationNumber: 'WB01ZZ0002', reason: 'KEY_ALWAYS_ON' },
    { registrationNumber: 'WB01ZZ0003', reason: 'KEY_NEVER_ON_STANDING' },
  ],
  signalsNotWorking: [{ registrationNumber: 'WB01ZZ0004', signals: ['speed', 'odometer'] }],
};

describe('IdlingCoverage', () => {
  it('keeps the threshold and missing GPS warning visible while the breakdown is collapsed', () => {
    const { container } = render(
      <IdlingCoverage
        totals={{ ...TOTALS, unverifiedHours: 4 }}
        limitMin={20}
        measured={{
          ...MEASURED,
          notMeasured: [{ registrationNumber: 'WB01ZZ0005', reason: 'NO_DATA' }],
        }}
      />,
    );
    const disclosure = container.querySelector('.coverage-details');
    const summary = disclosure.querySelector('summary');
    expect(disclosure).not.toHaveAttribute('open');
    expect(summary).toHaveTextContent('Excess: stops of 20 min or more');
    expect(screen.getByText('1 truck has no GPS data')).toBeVisible();
    const short = screen.getByText(/Short stops \(under 20 min\):/);
    expect(short).not.toBeVisible();
    fireEvent.click(summary);
    expect(disclosure).toHaveAttribute('open');
    expect(short).toBeVisible();
    expect(screen.getByText(/No GPS data received: WB01ZZ0005/)).toBeVisible();
    fireEvent.click(summary);
    expect(short).not.toBeVisible();
    expect(screen.getByText('1 truck has no GPS data')).toBeVisible();
  });

  it('lists the key-on trucks, long and short stops apart', () => {
    render(<IdlingCoverage totals={TOTALS} limitMin={20} keyOn={KEY_ON} measured={MEASURED} />);
    const block = within(
      screen.getByText('Key on while standing: 10 h, up to ₹871').closest('details'),
    );
    const row = within(block.getByRole('row', { name: /WB01ZZ0001/ }));
    expect(row.getByText('30 min in 1 stop')).toBeInTheDocument();
    expect(row.getByText('2.5 h in 20 stops')).toBeInTheDocument();
    expect(row.getByText('₹240')).toBeInTheDocument();
  });

  it('names the trucks nobody can measure, each with its reason', () => {
    render(<IdlingCoverage totals={TOTALS} limitMin={20} keyOn={KEY_ON} measured={MEASURED} />);
    const block = within(
      screen.getByText('Engine running is measured for 2 of 14 trucks').closest('details'),
    );
    expect(block.getByText(/Only the key signal: 10 trucks/)).toBeInTheDocument();
    expect(block.getByText(/always on.*: WB01ZZ0002$/)).toBeInTheDocument();
    expect(block.getByText(/never on while the truck stands.*: WB01ZZ0003$/)).toBeInTheDocument();
    expect(block.getByText(/^Speed and km signal not working.*: WB01ZZ0004$/)).toBeInTheDocument();
  });

  it('claims no cost cover when no truck has an engine signal', () => {
    render(
      <IdlingCoverage
        totals={{ hours: 0, ignitionHours: 2 }}
        limitMin={20}
        measured={{ trucks: 3, engineTrucks: 0, keyOnTrucks: 3 }}
      />,
    );
    expect(screen.getByText(/^Not measured: no GPS box here/)).toBeInTheDocument();
    expect(screen.queryByText(/Cost covers/)).toBeNull();
  });

  it('an older server: only what it sent', () => {
    render(<IdlingCoverage totals={{ hours: 2, unpricedHours: 0 }} limitMin={20} />);
    expect(screen.getByText(/Cost covers 2.0 h of 2.0 h/)).toBeInTheDocument();
    expect(screen.queryByText(/measured for/)).toBeNull();
  });
});
