const houseImage = {
  src: 'media/news/articles/dom-a-house-cover.jpg', width: 1400, height: 700,
  alt: 'Дом A–House в Большом Афанасьевском переулке'
};
const imageTypes = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const unsharedRoutes = new Set(['404', 'search', 'press/archive', 'press/books']);
const entities = { amp: '&', apos: "'", quot: '"', nbsp: ' ', laquo: '«', raquo: '»', ndash: '–', mdash: '—', hellip: '…' };
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export const publicSiteBase = (base, origin) => new URL(base, origin || 'https://anton-gorokhovatsky.github.io');

export function pageDescription(page, html) {
  if (page.description) return page.description;
  for (const [, paragraph] of html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = paragraph.replace(/<[^>]*>/g, '').replace(/&([a-z]+);/gi, (whole, name) => entities[name] ?? whole)
      .replace(/\s+/gu, ' ').trim();
    if (text.length >= 50) return text;
  }
  return page.section || 'Материалы A–House об архитектуре, дизайне и культуре.';
}

function descriptionExcerpt(text) {
  if (text.length <= 180) return text;
  const excerpt = text.slice(0, 180).replace(/\s+\S*$/u, '').replace(/[,;:–—-]+$/u, '').trim();
  return excerpt + '…';
}

export function shareImageFor(page) {
  if (page.shareImage === null) return null;
  const specified = page.shareImage ?? page.event?.homePhoto ?? page.event?.photos?.[0] ?? page.pressBook?.image ?? page.pressIssue?.cover;
  const source = typeof specified === 'string' ? specified : specified?.src ?? specified?.file;
  if (!source?.startsWith('media/')) return page.event ? null : houseImage;
  return typeof specified === 'string' ? { src: source } : { ...specified, src: source };
}

export function isShareable(page) {
  return !unsharedRoutes.has(page.slug) && !page.slug.startsWith('a-private/');
}

export function shareMetadata(page, description, publicBase, canonical) {
  if (!isShareable(page)) return '';
  const address = canonical ?? new URL(page.slug === 'home' ? '' : page.slug + '/', publicBase).href;
  const image = shareImageFor(page);
  const photo = image && new URL(image.src, publicBase).href;
  const summary = descriptionExcerpt(description);
  const title = page.title.replace(/ — (?:A–House|A–News)$/u, '');
  const isArticle = Boolean(page.published || (page.journal && !page.journalListing));
  const graph = {
    locale: 'ru_RU', type: isArticle ? 'article' : 'website', site_name: page.journal ? 'A–News' : 'A–House',
    title, description: summary, url: address, image: photo,
    'image:type': image && imageTypes[image.src.split('.').at(-1).toLowerCase()],
    'image:width': image?.width, 'image:height': image?.height, 'image:alt': image?.alt
  };
  const twitter = {
    card: image && (!image.height || image.width >= image.height) ? 'summary_large_image' : 'summary',
    title, description: summary, image: photo, 'image:alt': image?.alt
  };
  const metas = (attributes, prefix, items) => Object.entries(items).filter(([, value]) => value)
    .map(([key, value]) => `<meta ${attributes}="${prefix}:${key}" content="${escape(value)}">`);
  return [`<link rel="canonical" href="${escape(address)}">`, ...metas('property', 'og', graph), ...metas('name', 'twitter', twitter)].join('\n  ');
}

export function standaloneCanonical(html) {
  for (const [link] of html.matchAll(/<link\b[^>]*>/gi)) {
    if (/\srel\s*=\s*["']canonical["']/i.test(link)) return link.match(/\shref\s*=\s*["']([^"']+)["']/i)?.[1];
  }
}

export function standaloneMetadata(html, page, publicBase) {
  const description = pageDescription(page, html);
  const share = shareMetadata(page, description, publicBase, standaloneCanonical(html));
  return html.replace(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi, tag =>
    /\s(?:name|property)\s*=\s*["'](?:description|(?:og|twitter):[^"']+)["']/i.test(tag) ? '' : tag)
    .replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi, '')
    .replace('</head>', () => `  <meta name="description" content="${escape(description)}">\n  ${share}\n</head>`);
}
