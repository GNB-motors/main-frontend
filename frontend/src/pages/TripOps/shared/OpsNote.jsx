import { Info, TriangleAlert } from 'lucide-react';
import './tripOps.css';

/** A note that explains a number (skill §6.8). Tone `warn`/`bad` for a problem worth acting on. */
export default function OpsNote({ tone = 'neutral', children }) {
  const Icon = tone === 'neutral' ? Info : TriangleAlert;
  return (
    <div className={`tops-note${tone !== 'neutral' ? ` tops-note--${tone}` : ''}`}>
      <Icon size={16} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
