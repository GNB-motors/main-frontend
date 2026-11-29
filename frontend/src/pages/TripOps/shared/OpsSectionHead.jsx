import './tripOps.css';

/** The title row above a group of cards: no card around it, actions on the right (skill §5). */
export default function OpsSectionHead({
  title,
  count = null,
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
        </Title>
        {subtitle ? <p className="tops-section-sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="tops-section-actions">{actions}</div> : null}
    </div>
  );
}
