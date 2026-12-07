import './tripOps.css';

/** Neutral by default; a tone only for a status the user should act on (skill §6.12). */
export default function OpsPill({ tone = 'neutral', small = false, title, children }) {
  const cls = ['tops-pill', tone !== 'neutral' && `tops-pill--${tone}`, small && 'tops-pill--sm']
    .filter(Boolean)
    .join(' ');
  return (
    <span className={cls} title={title}>
      {children}
    </span>
  );
}
