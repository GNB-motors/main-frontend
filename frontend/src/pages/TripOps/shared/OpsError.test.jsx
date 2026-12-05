import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import OpsError from './OpsError';

describe('OpsError', () => {
  it('shows the empty state, not a red error and no Try again, when a section’s read answers 404', () => {
    const { container } = render(<OpsError error={{ status: 404 }} onRetry={vi.fn()} />);
    expect(screen.getByText('Not available yet')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(container.querySelector('.es svg')).not.toBeNull();
  });

  it('keeps the red error for a real failure, and for a failed save', () => {
    render(<OpsError error={{ status: 500, message: 'Boom' }} onRetry={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load this section');
    render(<OpsError title="The cause was not saved" error={{ status: 404 }} />);
    expect(screen.getAllByRole('alert')[1]).toHaveTextContent('The cause was not saved');
  });
});
