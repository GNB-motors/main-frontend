import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AddFuelRecord from './AddFuelRecord';
import billPhotoService from '../../../services/billPhotoService';
import * as chatUpload from '../chatUploadStore';

vi.mock('../../../services/billPhotoService', () => ({ default: { uploadBillCapture: vi.fn() } }));

const setPhone = (phone) =>
  vi.stubGlobal('matchMedia', (query) => ({
    matches: phone,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
const setup = () =>
  render(
    <MemoryRouter>
      <AddFuelRecord vehicles={[]} vehiclesError={null} onRetryVehicles={vi.fn()} />
    </MemoryRouter>,
  );

beforeEach(() => {
  chatUpload.reset();
  setPhone(false);
});
afterEach(() => vi.unstubAllGlobals());

it('shows a button for bill photos and one for a WhatsApp chat', async () => {
  setup();
  expect(screen.getAllByRole('button').map((button) => button.textContent.trim())).toEqual([
    'Upload WhatsApp chat',
    'Add bill photo',
  ]);
  expect(screen.queryByRole('link', { name: 'Enter by hand' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Upload WhatsApp chat' }));
  expect(chatUpload.getState().dialogOpen).toBe(true);
});

it('keeps typing a bill in one click away, inside the photo dialog', async () => {
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Add bill photo' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add bill photos' });
  expect(within(dialog).getByRole('link', { name: 'Enter by hand' })).toHaveAttribute(
    'href',
    '/mileage-tracking/new',
  );
});

it('puts Enter by hand on the page when bill photos are not switched on', async () => {
  billPhotoService.uploadBillCapture.mockRejectedValue({ status: 404 });
  setup();
  const photo = new File(['x'], 'one.jpg', { type: 'image/jpeg' });
  // jsdom has no File.arrayBuffer, and Node 20 refuses to hash a bare ArrayBuffer from jsdom.
  photo.arrayBuffer = async () => new Uint8Array([1]);
  fireEvent.click(screen.getByRole('button', { name: 'Add bill photo' }));
  fireEvent.change(await screen.findByLabelText('Bill photo'), { target: { files: [photo] } });
  fireEvent.click(await screen.findByRole('button', { name: 'Upload 1 photo' }));

  expect(await screen.findByRole('link', { name: 'Enter by hand' })).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.queryByRole('button', { name: 'Add bill photo' })).not.toBeInTheDocument();
});

it('uses one button with a menu of all three on a phone', async () => {
  setPhone(true);
  setup();
  expect(screen.getAllByRole('button')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Add fuel record' }));
  const menu = await screen.findByRole('dialog', { name: 'Add fuel record' });
  expect(within(menu).getByRole('button', { name: 'Add bill photo' })).toBeInTheDocument();
  expect(within(menu).getByRole('button', { name: 'Upload WhatsApp chat' })).toBeInTheDocument();
  expect(within(menu).getByRole('link', { name: 'Enter by hand' })).toBeInTheDocument();
});
