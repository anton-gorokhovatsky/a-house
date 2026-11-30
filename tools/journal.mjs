import { journalArchive, journalStories } from '../src/data/journal.mjs';

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const dates = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const storyURL = story => '@@ROOT@@news/' + story.slug + '/';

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

export function renderJournal(page) {
  if (page.journal === true) {
    const [feature, ...more] = journalStories;
    return `<main id="site-content" class="home-editorial journal-page" tabindex="-1" data-restore-fragment>
      <header class="journal-masthead">
        <div><h1>A–News</h1><p>Журнал A–House об архитектуре, дизайне и культуре.</p></div>
        <nav class="home-links" aria-label="Журнал A–News"><a href="#architecture">Архитектура</a><a href="${journalArchive}">Весь архив A–News</a></nav>
      </header>
      ${storyCard(feature, true)}
      <section id="architecture" aria-labelledby="journal-architecture-heading">
        <h2 id="journal-architecture-heading">Ещё об архитектуре</h2>
        <div class="journal-stories">${more.map(story => storyCard(story)).join('\n')}</div>
      </section>
    </main>`;
  }
  const story = journalStories.find(entry => entry.slug === page.journal);
  const related = journalStories.filter(entry => entry !== story);
  return `<main id="site-content" class="home-editorial publication-reader journal-reader" tabindex="-1">
    <article>
      <header class="publication-heading">
        <nav class="publication-meta" aria-label="Журнал A–News"><a href="@@ROOT@@news/">Журнал A–News</a><a href="@@ROOT@@news/#architecture">Архитектура</a></nav>
        ${metadata(story)}
        <h1>${escape(story.title)}</h1>
        <p class="journal-summary">${escape(story.lead)}</p>
      </header>
      ${picture(story.image, true)}
      <div class="publication-body">${story.text}<p><a href="${story.source}">Полная публикация в архиве A–News</a></p></div>
      <section class="journal-related" aria-labelledby="journal-related-heading">
        <h2 id="journal-related-heading">Дальше по теме</h2>
        <ul>${related.map(entry => `<li><a href="${storyURL(entry)}">${escape(entry.title)}</a></li>`).join('')}</ul>
      </section>
    </article>
  </main>`;
}
