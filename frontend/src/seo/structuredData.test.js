import { describe, expect, it } from 'vitest';
import structuredData from './structuredData.js';
import CAPABILITIES from './capabilities.js';
import PUBLIC_PAGES from './publicPages.js';
import FAQS from '../pages/landing-page-v2/components/faqData.js';

const page = (path) => PUBLIC_PAGES.find((each) => each.path === path);
const byType = (data, type) => data['@graph'].find((node) => node['@type'] === type);

describe('structuredData', () => {
  const home = structuredData(page('/'));

  it('describes the organisation, site and product on the home page', () => {
    expect(home['@context']).toBe('https://schema.org');
    expect(home['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'WebSite',
      'WebPage',
      'SoftwareApplication',
      'FAQPage',
    ]);
    expect(byType(home, 'Organization').url).toBe('https://www.gnbedge.in/');
    expect(byType(home, 'Organization').logo).toBe('https://www.gnbedge.in/gnb-truck.svg');
    expect(byType(home, 'SoftwareApplication').featureList).toEqual(CAPABILITIES);
  });

  it('publishes the same questions and answers the page shows', () => {
    const faq = byType(home, 'FAQPage');
    expect(faq.mainEntity).toHaveLength(FAQS.length);
    faq.mainEntity.forEach((entry, index) => {
      expect(entry.name).toBe(FAQS[index].q);
      expect(entry.acceptedAnswer.text).toBe(FAQS[index].a);
    });
  });

  it('claims no price, rating or review', () => {
    const json = JSON.stringify(home);
    expect(json).not.toMatch(/"(offers|aggregateRating|review|price)"/);
  });

  it('gives phone numbers in international form', () => {
    byType(home, 'Organization').contactPoint.forEach((point) => {
      expect(point.telephone).toMatch(/^\+91\d{10}$/);
      expect(point.email).toContain('@');
    });
  });

  it('gives every other page a web page and a breadcrumb trail back to home', () => {
    const data = structuredData(page('/trips'));
    expect(data['@graph'].map((node) => node['@type'])).toEqual(['WebPage', 'BreadcrumbList']);
    expect(byType(data, 'WebPage').url).toBe('https://www.gnbedge.in/trips');
    expect(byType(data, 'BreadcrumbList').itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.gnbedge.in/' },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Trip management',
        item: 'https://www.gnbedge.in/trips',
      },
    ]);
  });

  it('links each page to the site and organisation defined on the home page', () => {
    const webPage = byType(structuredData(page('/about')), 'WebPage');
    expect(webPage.isPartOf['@id']).toBe(byType(home, 'WebSite')['@id']);
    expect(webPage.about['@id']).toBe(byType(home, 'Organization')['@id']);
  });

  it.each(PUBLIC_PAGES)('$path serialises to JSON', (each) => {
    expect(() => JSON.parse(JSON.stringify(structuredData(each)))).not.toThrow();
  });
});
