import { describe, expect, it } from 'vitest';
import routeAssets from './routeAssets.js';

const manifest = {
  'index.html': { file: 'assets/index-a.js', css: ['assets/index-a.css'], isEntry: true },
  'src/pages/Fuel.jsx': {
    file: 'assets/Fuel-b.js',
    css: ['assets/Fuel-b.css'],
    imports: ['index.html', '_Nav-c.js'],
    dynamicImports: ['src/pages/Heavy.jsx'],
  },
  '_Nav-c.js': { file: 'assets/Nav-c.js', css: ['assets/Nav-c.css'], imports: ['index.html'] },
  'src/pages/Heavy.jsx': { file: 'assets/Heavy-d.js', css: ['assets/Heavy-d.css'] },
  '_loop-e.js': { file: 'assets/loop-e.js', imports: ['_loop-f.js'] },
  '_loop-f.js': { file: 'assets/loop-f.js', imports: ['_loop-e.js'] },
};

describe('routeAssets', () => {
  it('collects the page chunk and everything it imports statically', () => {
    expect(routeAssets(manifest, 'src/pages/Fuel.jsx')).toEqual({
      css: ['/assets/index-a.css', '/assets/Nav-c.css', '/assets/Fuel-b.css'],
      js: ['/assets/index-a.js', '/assets/Nav-c.js', '/assets/Fuel-b.js'],
    });
  });

  it('leaves out chunks that are only imported on demand', () => {
    const { css, js } = routeAssets(manifest, 'src/pages/Fuel.jsx');
    expect(css).not.toContain('/assets/Heavy-d.css');
    expect(js).not.toContain('/assets/Heavy-d.js');
  });

  it('survives chunks that import each other', () => {
    expect(routeAssets(manifest, '_loop-e.js').js).toEqual([
      '/assets/loop-f.js',
      '/assets/loop-e.js',
    ]);
  });

  it('fails the build when the page is not in the manifest', () => {
    expect(() => routeAssets(manifest, 'src/pages/Gone.jsx')).toThrow(/not in the build manifest/);
  });
});
