import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import MapToolbar from './MapToolbar.jsx';
import useMapFullScreen from './useMapFullScreen.js';

vi.mock('../LocationSearch.jsx', () => ({ default: () => <input aria-label="Search the map" /> }));

function Harness({ enabled = true, onFit = () => {}, children }) {
  const { fullScreen, toggle } = useMapFullScreen({ enabled });
  return (
    <div data-testid="body" className={fullScreen ? 'is-full' : ''}>
      <MapToolbar tab="places" setFitNonce={onFit} fullScreen={fullScreen} onFullScreen={toggle} />
      {children}
    </div>
  );
}
const isFull = () => screen.getByTestId('body').className === 'is-full';

describe('the map buttons', () => {
  it('has a labelled button that fits everything, apart from the full-screen one', () => {
    const onFit = vi.fn();
    render(<Harness onFit={onFit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fit all' }));
    expect(onFit).toHaveBeenCalled();
    expect(isFull()).toBe(false);
  });

  it('fills the window and goes back with the button or with Escape', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
    expect(isFull()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Exit full screen' }));
    expect(isFull()).toBe(false);

    const closeLeg = vi.fn();
    window.addEventListener('keydown', closeLeg);
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(isFull()).toBe(false);
    // The first Escape only leaves full screen; what is open on the map stays open.
    expect(closeLeg).not.toHaveBeenCalled();
    window.removeEventListener('keydown', closeLeg);
  });

  it('leaves Escape to a dialog on top and to a field being typed in', () => {
    const view = render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
    fireEvent.keyDown(screen.getByLabelText('Search the map'), { key: 'Escape' });
    expect(isFull()).toBe(true);
    view.rerender(
      <Harness>
        <div role="dialog" />
      </Harness>,
    );
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(isFull()).toBe(true);
  });

  it('ends when a tab without a map opens', () => {
    const view = render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
    view.rerender(<Harness enabled={false} />);
    expect(isFull()).toBe(false);
    view.rerender(<Harness />);
    expect(isFull()).toBe(false);
  });
});
