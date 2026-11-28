import { expect, it } from 'vitest';
import { mapUnifiedRow } from './refuelRows';
it('preserves who accepted a WhatsApp slip', () => {
  expect(mapUnifiedRow({ slip: { channel: 'WHATSAPP', acceptedBy: 'AUTO' } })).toMatchObject({
    channel: 'WHATSAPP',
    acceptedBy: 'AUTO',
  });
  expect(mapUnifiedRow({ slip: { acceptedBy: 'PERSON' } }).acceptedBy).toBe('PERSON');
  expect(mapUnifiedRow({}).acceptedBy).toBeNull();
});
