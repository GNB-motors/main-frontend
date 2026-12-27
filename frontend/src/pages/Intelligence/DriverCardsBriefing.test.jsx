import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import DriverCardsBriefing from './DriverCardsBriefing';

const card = (id, kmInPeriod, trucks) => ({
  id,
  subject: 'driver',
  grade: 'NOT_ENOUGH_DATA',
  score: null,
  kmInPeriod,
  assignmentCoverage: { assignmentCount: 1, measuredDays: kmInPeriod == null ? 0 : 1, trucks },
});

describe('DriverCardsBriefing', () => {
  it('counts distinct trucks and real zero distance, and promises no scores', () => {
    render(
      <DriverCardsBriefing
        cards={[card('a', 0, ['WB11T0662']), card('b', null, ['WB11T0662'])]}
        onGrade={vi.fn()}
      />,
    );
    expect(
      within(screen.getByRole('group', { name: 'Measured distance' })).getByText('0 km'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'Assigned trucks' })).getByText('1'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/score|insufficient/i)).not.toBeInTheDocument();
  });
  it('keeps missing measurements and older API coverage unknown', () => {
    render(
      <DriverCardsBriefing
        cards={[{ id: 'a', grade: 'NOT_ENOUGH_DATA', score: null, kmInPeriod: null }]}
        onGrade={vi.fn()}
      />,
    );
    expect(
      within(screen.getByRole('group', { name: 'Measured distance' })).getByText('—'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'Assigned trucks' })).getByText('—'),
    ).toBeInTheDocument();
  });
  it('shows measured performance assessments when supplied by the API', () => {
    render(
      <DriverCardsBriefing cards={[{ id: 'a', grade: 'GOOD', score: 72 }]} onGrade={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: /Average score 72/ })).toBeInTheDocument();
  });
});
