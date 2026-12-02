import PageShell from './PageShell';
import './designScope.css';

/** Opt-in Vehicle360 layout. Existing pages keep their own styles until adopted. */
export default function DesignPage({ className = '', ...props }) {
  return <PageShell {...props} className={`ui-design ${className}`.trim()} />;
}
