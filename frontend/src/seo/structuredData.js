import SITE from './site.js';
import CAPABILITIES from './capabilities.js';
import canonicalUrl from './canonicalUrl.js';
import FAQS from '../pages/landing-page-v2/components/faqData.js';
import { SALES_PHONE, SUPPORT_EMAIL, SUPPORT_PHONE } from '../pages/Support/supportContact.js';

const ORGANIZATION_ID = `${SITE.origin}/#organization`;
const WEBSITE_ID = `${SITE.origin}/#website`;

const contactPoint = (contactType, digits) => ({
  '@type': 'ContactPoint',
  contactType,
  telephone: `+91${digits}`,
  email: SUPPORT_EMAIL,
  areaServed: SITE.country,
});

function organization() {
  return {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: SITE.name,
    url: `${SITE.origin}/`,
    logo: `${SITE.origin}${SITE.logoPath}`,
    description: SITE.summary,
    address: {
      '@type': 'PostalAddress',
      addressLocality: SITE.locality,
      addressRegion: SITE.region,
      addressCountry: SITE.country,
    },
    contactPoint: [
      contactPoint('sales', SALES_PHONE),
      contactPoint('customer support', SUPPORT_PHONE),
    ],
  };
}

function website() {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: SITE.name,
    url: `${SITE.origin}/`,
    inLanguage: 'en-IN',
    publisher: { '@id': ORGANIZATION_ID },
  };
}

// No `offers` and no ratings: there is no public price list or set of reviews
// to back them, and search engines act against structured data a page cannot
// support.
function softwareApplication() {
  return {
    '@type': 'SoftwareApplication',
    '@id': `${SITE.origin}/#software`,
    name: SITE.name,
    url: `${SITE.origin}/`,
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'Fleet management software',
    operatingSystem: 'Web',
    description: SITE.summary,
    featureList: CAPABILITIES,
    provider: { '@id': ORGANIZATION_ID },
  };
}

function faqPage() {
  return {
    '@type': 'FAQPage',
    '@id': `${SITE.origin}/#faq`,
    mainEntity: FAQS.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}

function breadcrumbs(page) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: canonicalUrl('/') },
      { '@type': 'ListItem', position: 2, name: page.name, item: canonicalUrl(page.path) },
    ],
  };
}

function webPage(page) {
  return {
    '@type': 'WebPage',
    '@id': `${canonicalUrl(page.path)}#webpage`,
    url: canonicalUrl(page.path),
    name: page.title,
    description: page.description,
    inLanguage: 'en-IN',
    isPartOf: { '@id': WEBSITE_ID },
    about: { '@id': ORGANIZATION_ID },
  };
}

/**
 * The JSON-LD document for one public page. The home page defines the
 * organisation, the site, the product and the FAQ; every other page refers
 * back to those by @id and adds its own breadcrumb trail.
 */
export default function structuredData(page) {
  const graph =
    page.path === '/'
      ? [organization(), website(), webPage(page), softwareApplication(), faqPage()]
      : [webPage(page), breadcrumbs(page)];
  return { '@context': 'https://schema.org', '@graph': graph };
}
