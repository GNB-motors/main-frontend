import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Truck } from 'lucide-react';
import EmptyState from './EmptyState';

describe('EmptyState', () => {
  it('shows the small picture, the title, the hint and the action for a table', () => {
    const { container } = render(
      <EmptyState
        title="No trips in this window"
        hint="Widen the date range."
        action={<button type="button">Clear filters</button>}
      />,
    );
    expect(screen.getByText('No trips in this window')).toBeInTheDocument();
    expect(screen.getByText('Widen the date range.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument();
    expect(container.querySelector('.es--table .es-art svg')).not.toBeNull();
    expect(container.querySelector('.es-art')).toHaveAttribute('aria-hidden', 'true');
  });

  it('draws the larger scene for a page, with unique gradient ids per instance', () => {
    const { container } = render(
      <>
        <EmptyState variant="page" title="No campaigns yet" />
        <EmptyState variant="page" title="No loads yet" />
      </>,
    );
    expect(container.querySelectorAll('.es--page')).toHaveLength(2);
    const ids = [...container.querySelectorAll('radialGradient')].map((g) => g.id);
    expect(new Set(ids).size).toBe(2);
  });

  it('uses a caller’s icon instead of the picture, and keeps a warning title toned', () => {
    const { container } = render(
      <EmptyState title="Truck not sending" tone="warning" icon={<Truck size={22} />} />,
    );
    expect(container.querySelector('.es-icon svg')).not.toBeNull();
    expect(container.querySelector('.es')).toHaveClass('es--warning');
  });
});
