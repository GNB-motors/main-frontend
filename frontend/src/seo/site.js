/**
 * Facts about the public site that every SEO output shares.
 *
 * `origin` is the only host search engines should index. The same build is
 * also served from the app host; canonical URLs, the sitemap and Open Graph
 * URLs must always point here, never at the host a request happened to use.
 *
 * `defaultTitle` must equal the <title> in index.html: it is what the signed-in
 * app keeps, and what a client-side move from a public page to the app restores.
 */
const SITE = {
  origin: 'https://www.gnbedge.in',
  name: 'GNB Edge',
  defaultTitle: 'TMS — Fleet Management',
  tagline: 'AI-native fleet and transport management platform',
  summary:
    'GNB Edge is an AI-native fleet and transport management platform for Indian truck fleets. It brings GPS tracking, trip dispatch, fuel and mileage monitoring, driver management, GST, e-way bills, ledgers and reporting onto one system, on web and mobile.',
  operator: 'GNB Motors',
  locality: 'Kolkata',
  region: 'West Bengal',
  country: 'IN',
  logoPath: '/gnb-truck.svg',
  socialImagePath: '/og-image.jpg',
  socialImageWidth: 1200,
  socialImageHeight: 630,
};

export default SITE;
