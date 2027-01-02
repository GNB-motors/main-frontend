import useCopy from '@/i18n/useCopy';
import REPORTS_COPY from '../copy';
import { formatDate, formatNumber, formatCurrency } from './mileageIntervalReportUtils';
import { AlertCell, MileageCell } from './mileageIntervalReportCells';

export function useMileageIntervalReportColumns() {
  const { t } = useCopy(REPORTS_COPY);
  return [
    {
      key: 'startDate',
      label: t('cycOldStart'),
      render: (row) => <div className="cell-primary">{formatDate(row.startDate || row.date)}</div>,
    },
    {
      key: 'endDate',
      label: t('cycOldEnd'),
      render: (row) => (
        <div className="cell-primary">
          {row.endDate ? (
            formatDate(row.endDate)
          ) : row.intervalStatus === 'ONGOING' ? (
            <span
              style={{
                display: 'inline-block',
                color: '#b45309',
                backgroundColor: '#fef3c7',
                padding: '1px 8px',
                borderRadius: '10px',
                fontSize: '11px',
                fontWeight: 600,
              }}
              title={t('cycOldOngoingHint')}
            >
              {t('cycOldOngoing')}
            </span>
          ) : (
            '—'
          )}
        </div>
      ),
    },
    {
      key: 'vehicle',
      label: t('colVehicle'),
      render: (row) => <div className="cell-primary font-medium">{row.vehicleNumber || '—'}</div>,
    },
    {
      key: 'driver',
      label: t('colDriver'),
      render: (row) => <div className="cell-primary">{row.driverName || '—'}</div>,
    },
    {
      key: 'pumpLocation',
      label: t('cycOldPump'),
      render: (row) => <div className="cell-primary">{row.pumpLocation || '—'}</div>,
    },
    {
      key: 'source',
      label: t('cycOldSource'),
      render: (row) => <div className="cell-primary">{row.source?.name || '—'}</div>,
    },
    {
      key: 'destination',
      label: t('cycOldDestination'),
      render: (row) => <div className="cell-primary">{row.destination?.name || '—'}</div>,
    },
    {
      key: 'startOdo',
      label: t('cycOldStartOdo'),
      align: 'right',
      render: (row) => <div className="cell-primary">{formatNumber(row.startOdo)}</div>,
    },
    {
      key: 'endOdo',
      label: t('cycOldEndOdo'),
      align: 'right',
      render: (row) => (
        <div className="cell-primary">
          {row.endOdo != null ? (
            formatNumber(row.endOdo)
          ) : row.intervalStatus === 'ONGOING' ? (
            <span
              style={{ color: '#9ca3af', fontSize: '11px', fontStyle: 'italic' }}
              title={t('cycOldAwaiting')}
            >
              {t('cycOldInProgress')}
            </span>
          ) : (
            '—'
          )}
        </div>
      ),
    },
    {
      key: 'distance',
      label: t('colDistance'),
      align: 'right',
      render: (row) => (
        <div className="cell-primary">
          {typeof row.distanceKm === 'number' ? `${row.distanceKm.toFixed(1)} km` : '—'}
        </div>
      ),
    },
    {
      key: 'fuel',
      label: t('cycOldFuel'),
      align: 'right',
      render: (row) => (
        <div className="cell-primary">
          {typeof row.fuelLiters === 'number' ? row.fuelLiters.toFixed(2) : '—'}
        </div>
      ),
    },
    {
      key: 'mileage',
      label: t('colMileage'),
      align: 'right',
      render: (row) => <MileageCell value={row.mileageKmPerL} quality={row.quality} />,
    },
    {
      key: 'def',
      label: t('cycOldDef'),
      align: 'right',
      render: (row) => (
        <div className="cell-primary">
          {typeof row.defLiters === 'number' ? `${row.defLiters.toFixed(1)} L` : '—'}
        </div>
      ),
    },
    {
      key: 'cost',
      label: t('cycOldCost'),
      align: 'right',
      render: (row) => (
        <div className="cell-primary" style={{ fontWeight: 600 }}>
          {formatCurrency(row.cost)}
        </div>
      ),
    },
    {
      key: 'alert',
      label: t('cycOldAlert'),
      render: (row) => <AlertCell alert={row.alert} />,
    },
  ];
}
