import SITE from './site.js';
import CAPABILITIES from './capabilities.js';
import canonicalUrl from './canonicalUrl.js';

/**
 * llms.txt: a plain-language summary of the site for AI assistants, in the
 * proposed llmstxt.org layout. No search or AI provider has committed to
 * reading it, so nothing depends on it; it costs one small file.
 */
export default function llmsTxt(pages) {
  const pageLines = pages
    .map((page) => `- [${page.name}](${canonicalUrl(page.path)}): ${page.description}`)
    .join('\n');
  const capabilityLines = CAPABILITIES.map((line) => `- ${line}`).join('\n');

  return `# ${SITE.name}

> ${SITE.summary}

${SITE.name} is operated by ${SITE.operator}. Head office: ${SITE.locality}, ${SITE.region}, India.

## What it does

${capabilityLines}

## Pages

${pageLines}

## Contact

- [Contact ${SITE.name}](${canonicalUrl('/contact-us')}): demos, sales and support
`;
}
