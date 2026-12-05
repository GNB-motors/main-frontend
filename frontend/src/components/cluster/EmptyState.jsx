import EmptySpotArt from './EmptySpotArt';
import EmptyHeroArt from './EmptyHeroArt';
import './EmptyState.css';

/**
 * EmptyState — the app's one "nothing here" treatment, in two sizes:
 *
 *  - variant "table" (default): a small picture, a title and a hint, centred
 *    inside a table or card. DataTable renders this for every empty list.
 *  - variant "page": a larger scene, a bigger title, the hint and one primary
 *    action — for a page or section that has no data at all yet.
 *
 * The contract is unchanged (PageState and DataTable rely on it):
 *  - `title`  what is missing, in the owner's words — never a bare "No data"
 *  - `hint`   why it is empty and what would change it
 *  - `action` the single next step
 *  - `tone`   'neutral' | 'warning' (something needs attention)
 *  - `icon`   replaces the picture with a lucide icon when a caller wants one
 *  - `compact` a smaller picture and less padding for tight cards
 */
export default function EmptyState({
  title = 'Nothing here yet',
  hint,
  action = null,
  tone = 'neutral',
  icon = null,
  compact = false,
  variant = 'table',
  className = '',
}) {
  const page = variant === 'page';
  const classes = [
    'es',
    page ? 'es--page' : 'es--table',
    compact && 'es--compact',
    tone === 'warning' && 'es--warning',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  let art = null;
  if (icon) art = <span className="es-icon">{icon}</span>;
  else if (page) art = <EmptyHeroArt width={compact ? 220 : 300} />;
  else art = <EmptySpotArt size={compact ? 64 : 88} />;

  return (
    <div className={classes}>
      <span className="es-art" aria-hidden="true">
        {art}
      </span>
      <div className="es-title">{title}</div>
      {hint ? <div className="es-hint">{hint}</div> : null}
      {action ? <div className="es-action">{action}</div> : null}
    </div>
  );
}
