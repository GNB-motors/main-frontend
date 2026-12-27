import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FleetLinkVehicleNotice from './FleetLinkVehicleNotice';
import FleetLinkContext from '../contexts/fleetLinkContext';
import { indexLinkHealth } from '../lib/fleetLink';

const wheelseye = (state) => ({
  accountId: 'w1',
  provider: 'WHEELSEYE',
  friendlyName: 'Test WheelsEye',
  state,
  vehicles: [{ registrationNumber: 'WB01ZZ0001' }],
});

function show(data, props) {
  const openPanel = vi.fn();
  const value = { enabled: true, data, error: null, index: indexLinkHealth(data), openPanel };
  render(
    <FleetLinkContext.Provider value={value}>
      <FleetLinkVehicleNotice reg="WB01ZZ0001" {...props} />
    </FleetLinkContext.Provider>,
  );
  return openPanel;
}

describe('FleetLinkVehicleNotice on a WheelsEye truck', () => {
  it('says WheelsEye, never FleetEdge, also for an Ashok Leyland truck', () => {
    show(
      { accounts: [], otherAccounts: [wheelseye('HEALTHY')] },
      { manufacturer: 'ASHOK LEYLAND' },
    );
    expect(screen.getByRole('button')).toHaveTextContent('WheelsEye connected');
  });

  it('asks to reconnect a dead login and opens the panel on it', () => {
    const openPanel = show(
      { accounts: [], otherAccounts: [wheelseye('NEEDS_RELINK')] },
      { telematicsProvider: 'WHEELSEYE' },
    );
    fireEvent.click(screen.getByRole('button', { name: /WheelsEye data paused/ }));
    expect(openPanel).toHaveBeenCalledWith('w1');
  });

  it('keeps the FleetEdge label for a truck that is on FleetEdge too', () => {
    const fleetEdge = {
      accountId: 'f1',
      state: 'HEALTHY',
      vehicles: [{ registrationNumber: 'WB01ZZ0001' }],
    };
    show(
      { accounts: [fleetEdge], otherAccounts: [wheelseye('HEALTHY')] },
      { telematicsProvider: 'FLEETEDGE' },
    );
    expect(screen.getByRole('button')).toHaveTextContent('FleetEdge connected');
  });
});
