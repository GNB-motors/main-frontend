import './tripOps.css';

/**
 * The title row above a group of cards: no card around it, actions on the
 * right (skill §5). `pill` sits beside the title at the normal 12px size — the
 * location pill (OpsScopePill) says which location the page is showing.
 */
export default function OpsSectionHead({
  title,
  count = null,
  pill = null,
  subtitle,
  actions = null,
  as = 'h1',
}) {
  const Title = as;
  return (
    <div className="tops-section-head">
      <div>
        <Title className="tops-section-title">
          {title}
          {count != null ? <small>{count}</small> : null}
          {pill ? <span className="tops-section-pill">{pill}</span> : null}
        </Title>
        {subtitle ? <p className="tops-section-sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="tops-section-actions">{actions}</div> : null}
    </div>
  );
}
