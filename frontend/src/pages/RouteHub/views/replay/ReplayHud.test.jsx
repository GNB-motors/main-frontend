import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import ReplayHud from './ReplayHud';

const frame = (speed) => ({
  speed,
  km: 12,
  at: new Date('2026-12-01T10:00:00Z'),
});

const speedBlock = (container) => container.querySelectorAll('.v')[1];

describe('replay HUD speed', () => {
  it('shows "—" for a fix with no speed and never colours it as overspeed', () => {
    const { container } = render(<ReplayHud frame={frame(null)} limitKmh={50} />);
    expect(container.textContent).toContain('—');
    expect(container.textContent).not.toContain('0 km/h');
    expect(speedBlock(container).style.color).not.toBe('rgb(194, 50, 58)');
  });

  it('colours a real speed above the limit', () => {
    const { container } = render(<ReplayHud frame={frame(80)} limitKmh={50} />);
    expect(speedBlock(container).style.color).toBe('rgb(194, 50, 58)');
  });
});
