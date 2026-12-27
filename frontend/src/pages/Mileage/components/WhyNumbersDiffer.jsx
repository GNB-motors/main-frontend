import { ChevronDown } from 'lucide-react';

/**
 * How the table counts, and the one place that says why its figures can differ
 * from FleetEdge. The FleetEdge part is only for a fleet with engine reports.
 */
export default function WhyNumbersDiffer({ hasEngineReports }) {
  return (
    <div className="tmil-foot">
      <p>
        Open a truck to see its days. Distance is the truck&apos;s odometer; where it stands still
        or is not sent, GPS km are shown with ≈. Loaded and empty km come from finished trips.
        &quot;Now&quot; is where the truck stands right now, whatever dates are picked.
      </p>
      {hasEngineReports ? (
        <details className="tmil-why">
          <summary>
            Why FleetEdge can show other figures <ChevronDown size={14} aria-hidden="true" />
          </summary>
          <ul>
            <li>
              <b>FleetEdge has two reports, and they do not always agree.</b> We take its fuel
              report of the day. When that report covers only part of the day, we take its
              performance report. If that one is missing too, the day is left out of diesel and km/L
              and counted as &quot;without a full report&quot;.
            </li>
            <li>
              <b>Km while a truck sent nothing.</b> When a truck is silent for over a day, we read
              the km from its odometer before and after. They are shown apart as &quot;not
              reported&quot;. A day report has no km for those days.
            </li>
            <li>
              <b>km/L uses the same days for both.</b> A day without diesel or without distance is
              left out of both.
            </li>
            <li>
              <b>Today is not finished.</b> Diesel of today arrives hour by hour, about an hour
              late.
            </li>
            <li>
              <b>DEF.</b> A DEF reading higher than the diesel of the same day is not believed and
              left out.
            </li>
            <li>
              <b>Loaded and empty km</b> come from your own trips. FleetEdge has no such figure.
            </li>
          </ul>
        </details>
      ) : null}
    </div>
  );
}
