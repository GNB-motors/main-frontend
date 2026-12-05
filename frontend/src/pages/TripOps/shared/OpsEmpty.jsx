import EmptyState from '../../../components/cluster/EmptyState';

/**
 * Says what is missing, why, and what to do next — never an empty frame
 * (skill §10). The app's shared EmptyState: the small picture inside a table
 * or card by default, `variant="page"` for a page or section with no data yet.
 */
export default function OpsEmpty({
  title,
  children,
  action = null,
  variant = 'table',
  compact = false,
}) {
  return (
    <EmptyState title={title} hint={children} action={action} variant={variant} compact={compact} />
  );
}
