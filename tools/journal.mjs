import { journalStories } from '../src/data/journal.mjs';
import { journalListSlug, journalPress, journalRubrics, journalTopicsFor } from '../src/data/journal-taxonomy.mjs';
import { renderPrintIssue } from './archive.mjs';

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const dates = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const words = new Intl.Segmenter('ru', { granularity: 'word' });
const storyURL = story => '@@ROOT@@news/' + story.slug + '/';
const articleDestinations = new Map(journalStories.map(story => [story.source, storyURL(story)]));

export function linkJournalArticles(html) {
  return html.replace(/<a\b[^>]*>/gi, anchor => {
    const relationship = anchor.match(/\srel="([^"]*)"/i)?.[1];
    if (relationship?.split(/\s+/).includes('external')) return anchor;
    return anchor.replace(/(\shref=")([^"]+)"/i, (attribute, prefix, href) => {
      const destination = articleDestinations.get(href);
      return destination ? `${prefix}${destination}"` : attribute;
    });
  });
}

function publicationDay(date, time) {
  const stamp = time ? date + 'T' + time : date;
  return `<time datetime="${stamp}">${dates.format(new Date(date))}</time>`;
}

function metadata({ series, date }) {
  return `<p class="home-meta">${series ? `${escape(series)} · ` : ''}${publicationDay(date)}</p>`;
}

function articleDate({ date, time }, body) {
  const prose = body.replace(/<figcaption\b[^>]*>[\s\S]*?<\/figcaption>/gi, ' ')
    .replace(/<[^>]+>|&(?:#\d+|#x[\da-f]+|[a-z]+);/gi, ' ');
  let count = 0;
  for (const word of words.segment(prose)) if (word.isWordLike) count += 1;
  const minutes = Math.max(1, Math.ceil(count / 200));
  return `<p class="journal-article-date home-meta">${publicationDay(date, time)}<span>${minutes} мин чтения</span></p>`;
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
  const className = lead ? 'journal-lead' : 'journal-card';
  const photoRatio = lead && story.image ? ` style="--photo-ratio: ${story.image.width} / ${story.image.height}"` : '';
  const photoLink = story.image ? ' class="editorial-photo-link"' : '';
  return `<article class="${className}"${photoRatio}>
    ${story.image ? picture(story.image, lead) : ''}
    <div class="journal-card-copy">
      <${heading}><a${photoLink} href="${escape(storyURL(story))}">${escape(story.title)}</a></${heading}>
      ${story.lead ? `<p class="journal-summary">${escape(story.lead)}</p>` : ''}
      ${metadata(story)}
    </div>
  </article>`;
}

const listURL = selection => '@@ROOT@@' + journalListSlug(selection) + '/';

function journalNav(className, label, entries) {
  return `<nav class="${className}" aria-label="${escape(label)}"><ul role="list">${entries.map(entry =>
    `<li><a href="${listURL(entry)}"${entry.current ? ` aria-current="${entry.current}"` : ''}>${escape(entry.label)}</a></li>`
  ).join('')}</ul></nav>`;
}

function listingNavigation({ section, topic, view, number }) {
  const location = topic || view || number > 1 ? 'location' : 'page';
  const rubrics = journalNav('journal-rubrics', 'Разделы A–News', [
    { label: 'Все материалы', current: !section && location },
    ...journalRubrics.map(entry => ({ label: entry.label, section: entry, current: entry === section && location }))
  ]);
  const views = !section ? journalNav('journal-filters journal-views', 'Вид ленты A–News', [
    { label: 'Подборка', current: !view && location },
    { label: 'По дате', view: 'chronology', current: view && (number === 1 ? 'page' : 'location') }
  ]) : '';
  const press = section === journalPress;
  const topics = section ? journalNav('journal-filters', press ? 'Издания A–H Press' : `Темы раздела «${section.label}»`, [
    { label: press ? 'Все выпуски' : 'Все темы', section, current: !topic && (number === 1 ? 'page' : 'location') },
    ...section.topics.map(entry => ({ label: entry.label, section, topic: entry,
      current: entry === topic && (number === 1 ? 'page' : 'location') }))
  ]) : '';
  const current = [section?.label ?? 'Все материалы', topic?.label ?? (view === 'chronology' ? 'По дате' : '')]
    .filter(Boolean).join(' · ');
  return `<div class="journal-list-controls">
    <button class="journal-control-toggle" type="button" aria-controls="journal-options" aria-expanded="false" hidden>
      <span>Рубрики</span><span class="journal-control-current">${escape(current)}</span>
    </button>
    <div id="journal-options" class="journal-options">
      <div class="journal-toolbar">${rubrics}${views}</div>
      ${topics}
    </div>
  </div>`;
}

function listingPagination(listing) {
  const { number, total } = listing;
  if (total < 2) return '';
  const link = (number, title) => `<a href="${listURL({ ...listing, number })}">${title}</a>`;
  return `<nav class="journal-pagination home-links" aria-label="Страницы ленты">
    ${number > 1 ? link(number - 1, 'Новее') : ''}<span class="home-meta" aria-current="page">${number} из ${total}</span>
    ${number < total ? link(number + 1, 'Раньше') : ''}
  </nav>`;
}

function frontCover({ feature, latest }) {
  return `<div class="journal-front">
    ${storyCard(feature, true)}
    ${latest.length ? `<section class="journal-latest" aria-labelledby="journal-latest-heading">
      <h2 id="journal-latest-heading">Последние публикации</h2>
      <ul role="list">${latest.map(story => `<li>
        <h3><a href="${escape(storyURL(story))}">${escape(story.title)}</a></h3>
        <p class="home-meta">${publicationDay(story.date)}</p>
      </li>`).join('\n')}</ul>
    </section>` : ''}
  </div>`;
}

function chronologicalStories(stories) {
  return `<section aria-labelledby="journal-results-heading">
    <h2 id="journal-results-heading" class="screen-reader-only">Публикации по дате</h2>
    <ol class="journal-chronology" role="list">${stories.map(story => `<li>
      <p class="home-meta">${publicationDay(story.date)}</p>
      <div><h3><a href="${escape(storyURL(story))}">${escape(story.title)}</a></h3>
      ${story.lead ? `<p class="journal-summary">${escape(story.lead)}</p>` : ''}</div>
    </li>`).join('\n')}</ol>
  </section>`;
}

async function printIssues(topic, pressEditions, getPrintFileSize) {
  const topics = topic ? [topic] : journalPress.topics;
  const groups = await Promise.all(topics.map(async ({ id }) => {
    const edition = pressEditions.find(entry => entry.seriesId === id);
    if (!edition) throw new Error('Missing print edition for A–News: ' + id);
    const issues = await Promise.all(edition.issues.map(issue =>
      renderPrintIssue(edition, issue, getPrintFileSize, { heading: 'h3', download: true })));
    return `<section class="journal-edition" aria-labelledby="journal-edition-${id}">
      <h2 id="journal-edition-${id}">${escape(edition.archiveLabel || edition.edition)}</h2>
      ${edition.archiveNote ? `<p class="journal-edition-note">${escape(edition.archiveNote)}</p>` : ''}
      ${edition.latest ? `<p class="home-links journal-edition-member"><a href="@@ROOT@@a-friend/#${edition.latest.anchor}">Свежий номер в A–Friend</a></p>` : ''}
      <div class="journal-issues">${issues.join('\n')}</div>
    </section>`;
  }));
  return `<div class="journal-editions">${groups.join('\n')}</div>`;
}

async function renderListing(listing, { printEditions, getPrintFileSize }) {
  const { section, topic, view, stories, cover } = listing;
  const title = topic?.label ?? section?.label ?? 'Ранее';
  let content;
  if (section === journalPress) content = await printIssues(topic, printEditions, getPrintFileSize);
  else if (view === 'chronology') content = chronologicalStories(stories);
  else if (stories.length) content = `<section${!section && cover ? ' id="architecture"' : ''} class="journal-results" aria-labelledby="journal-results-heading">
    <h2 id="journal-results-heading"${section ? ' class="screen-reader-only"' : ''}>${escape(title)}</h2>
    <div class="journal-stories${section ? ' journal-filtered-stories' : ''}">${stories.map(story => storyCard(story)).join('\n')}</div>
  </section>`;
  else content = `<p class="journal-no-results">Пока нет публикаций в рубрике «${escape(title)}».</p>`;
  return `<main id="site-content" class="home-editorial journal-page" tabindex="-1" data-restore-fragment>
    <header class="journal-masthead">
      <div><h1 class="section-title">A–News</h1><p class="section-lead">Журнал A–House об архитектуре, дизайне и культуре.</p></div>
    </header>
    ${listingNavigation(listing)}
    ${cover ? frontCover(cover) : ''}
    ${content}
    ${listingPagination(listing)}
  </main>`;
}

function articleTopics(story) {
  const links = journalTopicsFor(story).map(({ section, topic }) => ({ section, topic, label: '#' + topic.label }));
  return journalNav('journal-article-topics', 'Рубрики материала', links);
}

const readingProgress = '<progress class="journal-progress" aria-label="Прогресс чтения" max="100" value="0" hidden></progress>';
const journalExit = '<p class="journal-visit journal-all home-links"><a href="@@ROOT@@news/">Все материалы журнала</a></p>';

function articleText(story, body) {
  const { credit, creditLabel = 'Фото' } = story.image;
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
    ${credit ? `<p class="journal-attribution home-meta"><span>${escape(creditLabel)}</span><span>${escape(credit)}</span></p>` : ''}
    ${story.visitorLink ? `<div class="home-links journal-visit"><a href="${story.visitorLink.href}">${escape(story.visitorLink.title)}</a></div>` : ''}
    ${articleTopics(story)}`;
}

function continuation(story, next, body) {
  const text = body.replace(/<(\/?)h2(?=[\s>])/g, '<$1h3');
  return `<article id="next-article" class="journal-related" aria-labelledby="journal-related-heading">
    ${readingProgress}
    <header class="journal-next">
      <p class="home-meta">Дальше по теме</p>
      <h2 id="journal-related-heading"><a href="${storyURL(next)}">${escape(next.title)}</a></h2>
      ${articleDate(next, body)}
      <p class="journal-connection">${escape(story.next.note)}</p>
    </header>
    ${articleText(next, text)}
  </article>
  ${journalExit}`;
}

export async function renderJournal(page, readSource, print) {
  if (page.journalListing) return renderListing(page.journalListing, print);
  const story = journalStories.find(entry => entry.slug === page.journal);
  const next = journalStories.find(entry => entry.slug === story.next?.slug);
  const [body, nextBody] = await Promise.all([
    readSource('data/journal/' + story.slug + '.html'),
    next ? readSource('data/journal/' + next.slug + '.html') : null
  ]);
  return `<main id="site-content" class="home-editorial publication-reader journal-reader" tabindex="-1">
    <article aria-labelledby="journal-article-title">
      ${readingProgress}
      <header class="publication-heading">
        <nav class="publication-meta" aria-label="Журнал A–News"><a href="@@ROOT@@news/">Журнал A–News</a></nav>
        <h1 id="journal-article-title">${escape(story.title)}</h1>
        ${articleDate(story, body)}
      </header>
      ${articleText(story, body)}
    </article>
    ${journalExit}
    ${next ? continuation(story, next, nextBody) : ''}
  </main>`;
}
