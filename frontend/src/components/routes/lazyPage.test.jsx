import { Suspense } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import lazyPage from './lazyPage.js';

const Hello = ({ name = 'page' }) => <p>hello {name}</p>;
const loader = () => vi.fn(() => Promise.resolve({ default: Hello }));
const inSuspense = (Page, props) => (
  <Suspense fallback={<span>loading</span>}>
    <Page {...props} />
  </Suspense>
);

describe('lazyPage', () => {
  it('behaves like React.lazy until it is preloaded', async () => {
    const load = loader();
    const Page = lazyPage(load);
    expect(load).not.toHaveBeenCalled();

    render(inSuspense(Page, { name: 'trips' }));
    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(await screen.findByText('hello trips')).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('renders without suspending once preload has resolved', async () => {
    const Page = lazyPage(loader());
    await Page.preload();

    // A synchronous server render shows the fallback for anything that suspends.
    const html = renderToString(inSuspense(Page, { name: 'about' }));
    expect(html).toContain('hello');
    expect(html).toContain('about');
    expect(html).not.toContain('loading');
  });

  it('keeps the page mounted when its chunk arrives after the first render', async () => {
    const mounts = vi.fn();
    const Counted = () => {
      mounts();
      return <p>counted</p>;
    };
    const Page = lazyPage(() => Promise.resolve({ default: Counted }));

    const view = render(inSuspense(Page));
    await screen.findByText('counted');
    const node = screen.getByText('counted');
    view.rerender(inSuspense(Page));
    expect(screen.getByText('counted')).toBe(node);
  });

  it('rejects preload when the chunk cannot be loaded', async () => {
    const Page = lazyPage(() => Promise.reject(new Error('chunk gone')));
    await expect(Page.preload()).rejects.toThrow('chunk gone');
  });
});
