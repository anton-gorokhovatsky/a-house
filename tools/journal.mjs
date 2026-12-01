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

function publicationDay(date) {
  return `<time datetime="${date}">${dates.format(new Date(date))}</time>`;
}

function metadata({ series, date }) {
  return `<p class="home-meta">${escape(series)} · ${publicationDay(date)}</p>`;
}

function articleDate({ date, time }) {
  const [year, month, day] = date.split('-');
  const stamp = time ? date + 'T' + time : date;
  const label = [day + '.' + month + '.' + year, time].filter(Boolean).join(', ');
  return `<p class="journal-article-date home-meta"><time datetime="${stamp}">${label}</time></p>`;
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
    <div class="journal-card-copy">
      <${heading}><a href="${storyURL(story)}">${escape(story.title)}</a></${heading}>
      <p class="journal-summary">${escape(story.lead)}</p>
      ${metadata(story)}
    </div>
  </article>`;
}

function articleText(story, body) {
  // Gallery columns keep their image height before the lazy asset arrives.
  const text = body.replace(/<div class="journal-gallery">[\s\S]*?<\/div>/g, gallery =>
    gallery.replace(/<img\b[^>]*>/g, image => {
      const width = image.match(/\bwidth="(\d+)"/)?.[1];
      if (!width) return image;
      const size = '--journal-picture-size: ' + width + 'px';
      return image.includes(' style="')
        ? image.replace(' style="', ' style="' + size + '; ')
        : image.replace('<img ', '<img style="' + size + '" ');
    }));
  return `<div class="publication-body">${text}</div>
    ${story.image.credit ? `<p class="journal-attribution home-meta"><span>Фото</span><span>${escape(story.image.credit)}</span></p>` : ''}
    ${story.visitorLink ? `<div class="home-links journal-visit"><a href="${story.visitorLink.href}">${escape(story.visitorLink.title)}</a></div>` : ''}`;
}

function continuation(story, next, body) {
  const opening = body.match(/^\s*<p class="journal-standfirst">[\s\S]*?<\/p>/u)?.[0] ?? '';
  const remainder = body.slice(opening.length).replace(/<(\/?)h2(?=[\s>])/g, '<$1h3');
  return `<article class="journal-related" aria-labelledby="journal-related-heading">
    <header class="journal-next">
      <p class="home-meta">Дальше по теме</p>
      <h2 id="journal-related-heading"><a href="${storyURL(next)}">${escape(next.title)}</a></h2>
      ${articleDate(next)}
      <p class="journal-connection">${escape(story.next.note)}</p>
    </header>
    ${opening ? `<div class="publication-body">${opening}</div>` : ''}
    <details class="journal-continuation">
      <summary><span class="when-closed">Продолжить чтение</span><span class="when-open">Свернуть продолжение</span></summary>
      ${articleText(next, remainder)}
    </details>
  </article>`;
}

export async function renderJournal(page, readSource) {
  if (page.journal === true) {
    const [feature, ...more] = journalStories;
    more.sort((left, right) => right.date.localeCompare(left.date) ||
      (right.time ?? '').localeCompare(left.time ?? ''));
    const latest = more.slice(0, 2);
    const earlier = more.slice(latest.length);
    return `<main id="site-content" class="home-editorial journal-page" tabindex="-1" data-restore-fragment>
      <header class="journal-masthead">
        <div><h1>A–News</h1><p>Журнал A–House об архитектуре, дизайне и культуре.</p></div>
      </header>
      <div class="journal-front">
        ${storyCard(feature, true)}
        ${latest.length ? `<section class="journal-latest" aria-labelledby="journal-latest-heading">
          <h2 id="journal-latest-heading">Последние публикации</h2>
          <ul role="list">${latest.map(story => `<li>
            <h3><a href="${storyURL(story)}">${escape(story.title)}</a></h3>
            <p class="home-meta">${publicationDay(story.date)}</p>
          </li>`).join('\n')}</ul>
        </section>` : ''}
      </div>
      ${earlier.length ? `<section id="architecture" aria-labelledby="journal-architecture-heading">
        <h2 id="journal-architecture-heading">Ранее</h2>
        <div class="journal-stories">${earlier.map(story => storyCard(story)).join('\n')}</div>
      </section>` : ''}
      <p class="journal-archive home-links"><a href="${journalArchive}">Архив на прежнем сайте A–News</a></p>
    </main>`;
  }
  const story = journalStories.find(entry => entry.slug === page.journal);
  const next = journalStories.find(entry => entry.slug === story.next?.slug);
  const [body, nextBody] = await Promise.all([
    readSource('data/journal/' + story.slug + '.html'),
    next ? readSource('data/journal/' + next.slug + '.html') : null
  ]);
  return `<main id="site-content" class="home-editorial publication-reader journal-reader" tabindex="-1">
    <article aria-labelledby="journal-article-title">
      <header class="publication-heading">
        <nav class="publication-meta" aria-label="Журнал A–News"><a href="@@ROOT@@news/">Журнал A–News</a></nav>
        <h1 id="journal-article-title"${story.compactTitle ? ' class="journal-compact-title"' : ''}>${escape(story.title)}</h1>
        ${articleDate(story)}
      </header>
      ${articleText(story, body)}
    </article>
    ${next ? continuation(story, next, nextBody) : ''}
    <p class="journal-visit journal-all home-links"><a href="@@ROOT@@news/">Все материалы журнала</a></p>
  </main>`;
}
