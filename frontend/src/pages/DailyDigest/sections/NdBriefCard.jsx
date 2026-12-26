import { Check } from 'lucide-react';
import { formatINR } from '../../../utils/formatters';
import { onActivateKey } from '../../../utils/onActivateKey';
import { BRIEF_SECTION, BRIEF_FALLBACK } from './briefSections';

export default function NdBriefCard({ section, onOpenVehicle, rangeLabel = 'today' }) {
  const meta = BRIEF_SECTION[section.key] || BRIEF_FALLBACK;
  const vehicles = section.vehicles || [];
  const windowTitle = rangeLabel === 'today' ? 'Today' : 'Last 2 days';
  const Icon = meta.icon;

  return (
    <div className="nd-card nd-opcard" style={{ '--c': meta.c }}>
      <div className="nd-card-head">
        <h2>{section.key === 'excessIdling' ? 'Excess idling' : section.label}</h2>
        <span className="nd-sp" />
        <span className="nd-hint">{windowTitle} · top 5 vehicles</span>
      </div>
      {section.status === 'empty' && !section.partial ? (
        <div className="nd-empty">
          <span className="nd-ok">
            <Check size={22} />
          </span>
          <b>Clean {rangeLabel}</b>
          <span>{meta.clean}</span>
        </div>
      ) : section.rupees == null ? (
        <div className="nd-empty">
          <b>Cost unavailable</b>
          <span>{section.why || section.suggestedAction}</span>
        </div>
      ) : (
        <>
          <div className="nd-big">
            <span className="nd-v" style={{ color: meta.c }}>
              {formatINR(section.rupees)}
            </span>
            <span className="nd-u">
              <Icon size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              {meta.sub}
            </span>
          </div>
          {section.partial ? (
            <p className="nd-muted" role="status">
              Incomplete · {section.coverageNote}{' '}
              {(section.unavailableReasons || []).map((r) => r.message).join(' ')}
            </p>
          ) : null}
          <table className="nd-tbl">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>{meta.col}</th>
                <th className="nd-num">Cost {rangeLabel}</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((v) => (
                <tr
                  key={v.registrationNumber}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenVehicle(v.registrationNumber)}
                  onKeyDown={onActivateKey(() => onOpenVehicle(v.registrationNumber))}
                >
                  <td>
                    <span className="nd-plate">{v.registrationNumber}</span>
                  </td>
                  <td className="nd-muted">{meta.detail(v)}</td>
                  <td className="nd-num" style={{ color: meta.c }}>
                    {formatINR(v.rupees)}
                    {v.partial ? ' · Incomplete' : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
