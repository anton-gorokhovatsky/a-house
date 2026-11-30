import { journalArchive, journalStories } from '../src/data/journal.mjs';

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const dates = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const storyURL = story => '@@ROOT@@news/' + story.slug + '/';
const articleDestinations = new Map(journalStories.map(story => [story.source, storyURL(story)]));

export function linkJournalArticles(html) {
  return html.replace(/(\shref=")([^"]+)"/g, (attribute, prefix, href) => {
    const destination = articleDestinations.get(href);
    return destination ? `${prefix}${destination}"` : attribute;
  });
}

function metadata({ series, date }) {
  return `<p class="home-meta">${escape(series)} · <time datetime="${date}">${dates.format(new Date(date))}</time></p>`;
}

function picture(image, eager) {
  const source = '@@ROOT@@' + image.file;
  const responsive = image.small
    ? ` srcset="@@ROOT@@${image.small} ${image.smallWidth}w, ${source} ${image.width}w" sizes="(max-width: 48em) 90vw, 55vw"`
    : '';
  return `<figure class="journal-photo"><img src="${source}"${responsive} width="${image.width}" height="${image.height}" alt="${escape(image.alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"><figcaption>${escape(image.credit)}</figcaption></figure>`;
}

function storyCard(story, lead = false) {
  const heading = lead ? 'h2' : 'h3';
  return `<article class="${lead ? 'journal-lead' : 'journal-card'}">
    ${picture(story.image, lead)}
    <div>${metadata(story)}
      <${heading}><a href="${storyURL(story)}">${escape(story.title)}</a></${heading}>
      <p class="journal-summary">${escape(story.lead)}</p>
    </div>
  </article>`;
}

export async function renderJournal(page, readSource) {
  if (page.journal === true) {
    const [feature, ...more] = journalStories;
    more.sort((left, right) => right.date.localeCompare(left.date));
    return `<main id="site-content" class="home-editorial journal-page" tabindex="-1" data-restore-fragment>
      <header class="journal-masthead">
        <div><h1>A–News</h1><p>Журнал A–House об архитектуре, дизайне и культуре.</p></div>
      </header>
      ${storyCard(feature, true)}
      <section id="architecture" aria-labelledby="journal-architecture-heading">
        <h2 id="journal-architecture-heading">Ещё в журнале</h2>
        <div class="journal-stories">${more.map(story => storyCard(story)).join('\n')}</div>
      </section>
      <p class="journal-archive home-links"><a href="${journalArchive}">Архив A–News</a></p>
    </main>`;
  }
  const story = journalStories.find(entry => entry.slug === page.journal);
  const related = story.related.map(slug => journalStories.find(entry => entry.slug === slug));
  const body = await readSource('data/journal/' + story.slug + '.html');
  const visit = story.visitorLink;
  return `<main id="site-content" class="home-editorial publication-reader journal-reader" tabindex="-1">
    <article>
      <header class="publication-heading">
        <nav class="publication-meta" aria-label="Журнал A–News"><a href="@@ROOT@@news/">Журнал A–News</a></nav>
        ${metadata(story)}
        <h1>${escape(story.title)}</h1>
        ${story.separateCover ? '' : `<p class="journal-credit home-meta">Фото<span>${escape(story.image.credit)}</span></p>`}
      </header>
      ${story.separateCover ? picture(story.image, true) : ''}
      <div class="publication-body">${body}</div>
      ${visit ? `<div class="home-links journal-visit"><a href="${visit.href}">${escape(visit.title)}</a></div>` : ''}
      <section class="journal-related" aria-labelledby="journal-related-heading">
        <h2 id="journal-related-heading">Читайте также</h2>
        <ul>${related.map(entry => `<li><a href="${storyURL(entry)}">${escape(entry.title)}</a></li>`).join('')}</ul>
      </section>
    </article>
  </main>`;
}
