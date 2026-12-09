import { expect, it, vi } from 'vitest';
vi.mock('../../services/AlertInboxService', () => ({
  getInbox: vi.fn(),
  acknowledgeItem: vi.fn(),
  acknowledgeAll: vi.fn(),
}));
import { getInbox, acknowledgeItem } from '../../services/AlertInboxService';
import { OwnerAlertsService } from './OwnerAlertsService';
it('moves tracking and digest consumers to inbox reads and review ids', async () => {
  getInbox.mockResolvedValue({
    items: [
      {
        id: 'item',
        condition: 'SOS',
        subjectKey: 'WB11F8162',
        severity: 'critical',
        status: 'OPEN',
        sources: [],
      },
    ],
  });
  const signal = new AbortController().signal;
  const result = await OwnerAlertsService.getAlerts({ acknowledged: false }, signal);
  expect(getInbox).toHaveBeenCalledWith({ status: 'ALL', signal });
  expect(result.records[0]).toMatchObject({ id: 'item', severity: 'CRITICAL' });
  await OwnerAlertsService.acknowledgeAlert('item');
  expect(acknowledgeItem).toHaveBeenCalledWith('item');
});
