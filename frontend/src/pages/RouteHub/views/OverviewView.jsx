import { useState } from 'react';
import { KpiRow, RefreshButton, Seg } from '../routeHubShared.jsx';
import { OS_MAX_HOURS, RANGES } from './overview/overviewConstants.js';
import overviewKpis from './overview/overviewKpis.jsx';
import useOverviewData, { openDeviations } from './overview/useOverviewData.js';
import DeviationModule from './overview/DeviationModule.jsx';
import NetworkCard from './overview/NetworkCard.jsx';
import OverspeedModule from './overview/OverspeedModule.jsx';
import ProfitabilityModule from './overview/ProfitabilityModule.jsx';
import ReplayModule from './overview/ReplayModule.jsx';

export default function OverviewView({ go, toast, setBadge }) {
  const [hours, setHours] = useState(RANGES[0].value);
  const data = useOverviewData(hours, setBadge);
  const { deviation, overspeed, profit, utilization, vehicles, loading, first, load } = data;

  // The range of the numbers on screen: the new one is not there while it loads.
  const shownHours = data.hours ?? hours;
  const rangeLabel = RANGES.find((range) => range.value === shownHours).long;
  // Overspeed can look back only so far: its card says its own period.
  const overspeedLabel = shownHours > OS_MAX_HOURS ? `${OS_MAX_HOURS} hours` : rangeLabel;
  const open = openDeviations(deviation);
  const kpis = overviewKpis({
    deviation,
    open,
    overspeed,
    profit,
    utilization,
    vehicles,
    rangeLabel,
    overspeedLabel,
  });

  return (
    <section className="view">
      <div className="phead">
        <div className="t">
          <p>
            Your fleet in the last {rangeLabel}. Routes and costs always cover the last 30 days.
            Open any card for full detail.
          </p>
        </div>
        <div className="tools">
          <Seg options={RANGES} value={hours} onChange={setHours} />
          <RefreshButton
            onClick={() => {
              load();
              toast('Data refreshed');
            }}
            busy={loading}
          />
        </div>
      </div>

      <KpiRow items={kpis} n={5} loading={first} />

      <div className="bento">
        <NetworkCard go={go} first={first} profit={profit} overspeed={overspeed} />

        <div className="stack s4">
          <DeviationModule
            go={go}
            first={first}
            failed={deviation == null}
            openDev={open.events}
            summary={deviation?.summary || null}
          />
          <OverspeedModule
            go={go}
            first={first}
            periodLabel={overspeedLabel}
            overspeed={overspeed}
            vehicles={vehicles}
          />
        </div>

        <ProfitabilityModule
          go={go}
          first={first}
          failed={profit == null}
          routes={profit?.routes || []}
        />
        <ReplayModule
          go={go}
          first={first}
          periodLabel={rangeLabel}
          utilization={utilization}
          vehicles={vehicles}
        />
      </div>
    </section>
  );
}
