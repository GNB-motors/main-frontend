import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import ReceiptRow from './ReceiptRow';

/**
 * A chat-import row: a fuel photo a driver sent in a WhatsApp chat.
 * It reaches the same inbox as a guided receipt, so it looks like the others
 * and says what is still unsure about it.
 */
const chatRow = {
  _id: 'c1',
  status: 'READY',
  source: 'CHAT_IMPORT',
  vehicleReg: 'WB25R9540',
  plateText: 'WB25R9540',
  litres: 120,
  rate: 89.5,
  amount: 10740,
  phoneE164: '+919876543210',
  createdAt: '2026-11-10T10:00:00Z',
  truck: {
    status: 'AMBIGUOUS',
    bucket: 'AMBIGUOUS',
    plate: 'WB25R9540',
    vehicleId: null,
    candidates: [],
    source: 'CHAT',
  },
  time: {
    predicted: {
      at: '2026-11-10T13:10:00.000Z', // 6:40 pm in India
      source: 'SENSOR_RISE',
      evidence: { sensor: { litres: 120 } },
    },
  },
};

const renderRow = (d, props = {}) =>
  render(
    <table>
      <tbody>
        <ReceiptRow
          d={d}
          selectedIds={new Set()}
          setActiveDrawerId={() => {}}
          toggleSelectOne={() => {}}
          setPreviewImage={() => {}}
          handleSingleApprove={() => {}}
          {...props}
        />
      </tbody>
    </table>,
  );

/** The cell of a column: its one line, and everything its tooltip says. */
const cell = (label) => {
  const td = document.querySelector(`td[data-label="${label}"]`);
  return {
    line: td.textContent,
    all: td.querySelector('button')?.getAttribute('aria-label') ?? td.textContent,
  };
};

describe('ReceiptRow — a chat-import row', () => {
  it('says it came from a chat and that the truck is not identified', () => {
    renderRow(chatRow);

    expect(cell('Truck').line).toBe('WB25R9540Not identified');
    expect(cell('Truck').all).toContain('Truck not identified.');
    expect(cell('Truck').all).toContain('Came in through a WhatsApp chat.');
  });

  it('shows the predicted time when the photo has no time of its own', () => {
    renderRow(chatRow);

    expect(cell('Fill time').line).toBe('~ 10 Nov, 6:40 pm');
    expect(cell('Fill time').all).toContain('Predicted 10 Nov, 6:40 pm (tank rise)');
    expect(cell('Fill time').all).not.toContain('not read');
  });

  it('shows the time read from the photo when there is one', () => {
    renderRow({ ...chatRow, time: { value: '2026-11-10T08:30:00.000Z' } });

    expect(cell('Fill time').line).toBe('10 Nov, 2:00 pm');
    expect(cell('Fill time').all).toContain('Source not recorded');
    expect(cell('Fill time').all).not.toContain('Predicted');
  });

  it('says plainly that there is no time on the photo', () => {
    renderRow({ ...chatRow, time: {} });

    expect(cell('Fill time').line).toBe('Not read');
    expect(cell('Fill time').all).toContain('Fill time not read from the photo.');
  });

  it('names the sender and keeps the driver apart from them', () => {
    renderRow(chatRow);

    expect(cell('Driver').line).toBe('—');
    // Nobody said who this is, so it is a WhatsApp sender and not a person.
    expect(cell('Driver').all).toContain('Driver not known. WhatsApp sender: +919876543210.');
  });

  it('shows the person once somebody said who the WhatsApp name is', () => {
    renderRow({
      ...chatRow,
      senderPerson: { name: 'Test Driver', whatsappName: '🚚 ✨', source: 'SET' },
    });

    expect(cell('Driver').all).toContain('Driver not known. Uploaded by Test Driver.');
  });

  it('shows the market truck chip for a truck that is not in the fleet', () => {
    renderRow({ ...chatRow, market: true });

    expect(cell('Truck').line).toBe('WB25R9540Market');
    expect(cell('Truck').all).toContain('A market truck, not a fleet vehicle.');
  });

  it('says the truck is only a guess when several trucks fit', () => {
    renderRow({
      ...chatRow,
      truck: { ...chatRow.truck, candidates: [{ vehicleId: 'v1' }, { vehicleId: 'v2' }] },
    });

    expect(cell('Truck').line).toBe('WB25R9540Guess');
    expect(cell('Truck').all).not.toContain('not identified');
  });

  it('says the truck is only likely when the server says so', () => {
    renderRow({ ...chatRow, truck: { ...chatRow.truck, level: 'likely' } });

    expect(cell('Truck').line).toBe('WB25R9540Likely');
  });

  it('adds no tag to a certain truck, and says it is certain in the tooltip', () => {
    renderRow({ ...chatRow, truck: { ...chatRow.truck, bucket: 'EXACT' } });

    expect(cell('Truck').line).toBe('WB25R9540');
    expect(cell('Truck').all).toContain('The truck is certain.');
  });

  it('leaves a guided row the way it was', () => {
    renderRow({
      _id: 'g1',
      status: 'READY',
      vehicleReg: 'WB01AB1234',
      litres: 100,
      rate: 90,
      amount: 9000,
      billDatetime: '2026-11-09T10:00:00Z',
      createdAt: '2026-11-09T10:05:00Z',
    });

    expect(cell('Truck').all).toBe('WB01AB1234');
    expect(cell('Fill time').line).toContain('9 Nov');
    expect(cell('Fill time').all).toContain('Printed bill');
  });

  it('opens a single photo from the row, and a group of photos in the drawer only', () => {
    const setPreviewImage = vi.fn();
    const setActiveDrawerId = vi.fn();
    const { unmount } = renderRow(
      { ...chatRow, photos: [{ url: 'https://example.com/a.jpg' }] },
      { setPreviewImage, setActiveDrawerId },
    );
    fireEvent.click(screen.getByRole('button', { name: 'See the photo of WB25R9540' }));
    expect(setPreviewImage).toHaveBeenCalledWith({
      url: 'https://example.com/a.jpg',
      title: 'Fuel Slip · WB25R9540',
    });
    expect(setActiveDrawerId).not.toHaveBeenCalled();
    unmount();

    renderRow({
      ...chatRow,
      photos: [{ url: 'https://example.com/a.jpg' }, { url: 'https://example.com/b.jpg' }],
    });
    expect(screen.queryByRole('button', { name: /See the photo/ })).not.toBeInTheDocument();
  });
});

describe('ReceiptRow — what the server knows about the fill', () => {
  it('names the driver assigned to the truck', () => {
    renderRow({
      ...chatRow,
      driverAssigned: { driverId: 'd1', name: 'Ramesh', source: 'ASSIGNMENT' },
    });

    expect(cell('Driver').line).toBe('Ramesh');
    expect(cell('Driver').all).toContain('Assigned to the truck. The bill does not say who drove.');
  });

  it('shows the pump of the fill and where it came from', () => {
    renderRow({
      ...chatRow,
      pump: { name: 'Jhargram Pump 3', lat: 23.5, lng: 87.1, source: 'DETECTED_FILL' },
    });

    expect(screen.getByText('Jhargram Pump 3')).toBeInTheDocument();
    expect(cell('Station').all).toContain("Source: truck's detected fill");
  });

  it('shows the station name when there is no pump', () => {
    renderRow({ ...chatRow, stationName: 'IOCL Highway Service' });

    expect(screen.getByText('IOCL Highway Service')).toBeInTheDocument();
    expect(cell('Station').all).toContain('Source: photo');
  });

  it('shows the mileage against the usual of that truck', () => {
    renderRow({
      ...chatRow,
      mileage: {
        computed: 3.4,
        vsAverage: {
          average: 3.9,
          n: 8,
          source: 'FLEETEDGE',
          deltaPct: 12,
          verdict: 'worse',
        },
      },
    });

    const text = "3.4 km/L · 12% below this truck's usual 3.9 (8 fills)";
    expect(cell('Truck').all).toContain(text);
    // Below the usual is something to look at, so it is flagged in the row too.
    expect(cell('To check').line).toBe('Unusual mileage');
    expect(cell('To check').all).toContain(text);
  });

  it('never invents a verdict when the comparison is not there', () => {
    renderRow({ ...chatRow, mileage: { computed: 3.4 } });

    expect(cell('Truck').all).toContain('3.4 km/L · Comparison not available');
    expect(cell('To check').line).not.toContain('mileage');
  });

  it('never gives a photo chip to a reading that did not come from a photo', () => {
    renderRow({
      ...chatRow,
      odometerReading: 154200,
      odometerSource: 'DETECTED_FILL',
    });

    expect(cell('Odometer').line).toBe('1,54,200 km');
    expect(cell('Odometer').all).toContain("Source: truck's detected fill");
    expect(cell('Odometer').all).not.toContain('Dash Photo OCR');
  });
});
