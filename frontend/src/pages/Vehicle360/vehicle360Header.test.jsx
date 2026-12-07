import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HeroRow } from './vehicle360Header';

vi.mock('./VehicleModel3D', () => ({ default: () => <div>Model</div> }));
vi.mock('./VehicleMiniMap', () => ({ default: () => <div>Map</div> }));

/** A truck nobody measured: no CAN reading, no live position, no forecast. */
const mount = (props = {}) =>
  render(
    <MemoryRouter>
      <HeroRow
        reg="MH 12 AB 3456"
        fleetMaster={{}}
        fleetEdge={{}}
        health={null}
        livePosition={null}
        prediction={null}
        coverage={null}
        history={[]}
        ialert={null}
        telematicsProvider={null}
        {...props}
      />
    </MemoryRouter>,
  );

const readout = (label) => screen.getByText(label).closest('.v360-readout');

describe('truck with nothing measured', () => {
  it('shows "—" for the speed, the engine hours and the odometer', () => {
    mount();
    expect(readout('Speed').textContent).toContain('—');
    expect(readout('Speed').textContent).not.toContain('0 km/h');
    expect(readout('Engine hours').textContent).toContain('—');
    expect(readout('Odometer').textContent).toContain('—');
  });

  it('never invents litres from a guessed tank capacity', () => {
    mount();
    expect(screen.queryByText(/0 L/)).toBeNull();
    expect(screen.getAllByText('Awaiting sensor').length).toBeGreaterThan(0);
  });

  it('keeps the readings the backend did send', () => {
    mount({ livePosition: { speed: 42 }, health: { canOdo: 1200, engineRunHour: 8 } });
    expect(readout('Speed').textContent).toContain('42 km/h');
    expect(readout('Engine hours').textContent).toContain('8');
    expect(readout('Odometer').textContent).toContain('1,200 km');
  });
});
