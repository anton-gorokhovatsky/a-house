import { eventDate, eventDestination, isScheduledEvent } from './calendar.mjs';
import { festivalEditionLink } from './festival-routes.mjs';
import { firstHouse } from '../src/data/first-house.mjs';
import { journalStories } from '../src/data/journal.mjs';
import { moscowDay } from '../src/js/schedule-dates.js';

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const link = (href, title, className = '') => `<a${className ? ' class="' + className + '"' : ''} href="${escape(href)}">${escape(title)}</a>`;

export function renderVenueHours({ name, hours, cafe }) {
  return `<dl class="home-venue-hours">
    <div><dt>Дом</dt><dd>${escape(hours)}</dd></div>
    <div><dt>${escape(cafe.name)}</dt><dd>${escape(cafe.hours)}</dd>
      <dd><a class="home-cafe-menu" href="${escape(cafe.menu)}" aria-label="Меню кафе, ${escape(name)}">Меню</a></dd>
    </div>
  </dl>`;
}

export function renderVenueGallery(key, { label, credit, images }) {
  return `<figure class="home-place-media archive-gallery" data-gallery-arrows>
    <div class="archive-gallery-track" id="visit-${escape(key)}-photos" role="group" aria-label="${escape(label)}" tabindex="0">
      ${images.map(({ file, small, width, height, alt, cropTop }) => `<img${cropTop ? ' class="home-place-facade-detail"' : ''}
        src="@@ROOT@@media/${escape(small)}"
        srcset="@@ROOT@@media/${escape(small)} 800w, @@ROOT@@media/${escape(file)} ${width}w"
        sizes="(max-width: 48em) 90vw, 44vw" width="${width}" height="${height}" alt="${escape(alt)}" loading="lazy" decoding="async">`).join('\n      ')}
    </div>
    <figcaption>${escape(credit)}</figcaption>
  </figure>`;
}

export function renderFirstHouseCard() {
  const { title, aboutSection, address, map, opening, move, photo } = firstHouse;
  return `<article id="first-house">
    <h3>${escape(title)}</h3>
    <p class="home-address"><a class="home-map-link" href="${escape(map)}">${escape(address)}<span class="screen-reader-only"> на Яндекс Картах</span></a></p>
    <div class="home-visit-info">
      <p>${escape(opening.summary)}</p>
      <p>${escape(move.text)}</p>
    </div>
    <div class="home-links">
      ${link('@@ROOT@@about/#' + aboutSection, 'История первого Дома')}
      ${link('@@ROOT@@' + opening.path, 'Репортаж с открытия')}
    </div>
    <div class="home-place-materials">
      <figure class="home-place-media">
        <img src="@@ROOT@@media/${escape(photo.file)}" width="${photo.width}" height="${photo.height}" alt="${escape(photo.alt)}" loading="lazy">
        <figcaption>${escape(photo.caption)}</figcaption>
      </figure>
    </div>
  </article>`;
}

export function renderAIndexEntryLinks(entries) {
  return entries.map(({ title, href }) => link(href, title)).join('\n');
}

export function renderProjectNavigation(directions) {
  return directions.map(({ id, name, indexLabel = name }) => link('#' + id, indexLabel)).join('\n');
}

export function renderProjectDirectory(directions) {
  return directions.map(({ id, name, indexLabel = name, href, projects }) => {
    const sectionId = escape(id);
    const rows = projects.map(project => `<li>
      <a class="home-project-row" href="${escape(project.href)}">
        <span class="home-project-name">${escape(project.name)}</span>
        <span class="home-project-description">${escape(project.indexDescription || project.description)}</span>
      </a>
    </li>`).join('\n');
    return `<section class="home-direction" id="${sectionId}" tabindex="-1" aria-labelledby="title-${sectionId}">
      <header class="home-direction-heading sticky-section-heading">
        <h3 id="title-${sectionId}">${escape(indexLabel)}</h3>
        <p class="home-direction-brand">${href ? link(href, name) : escape(name)}</p>
      </header>
      <ul class="home-project-entries" role="list">${rows}</ul>
    </section>`;
  }).join('\n');
}

export function projectContexts(directions) {
  const contexts = new Map();
  for (const { id, name, indexLabel = name, href, projects } of directions) {
    const parents = [
      { href: '@@ROOT@@#projects', label: 'Все проекты' },
      { href: '@@ROOT@@#' + id, label: indexLabel }
    ];
    for (const url of [href, ...projects.map(project => project.href)]) {
      const localPage = url?.match(/^@@ROOT@@([\w/-]+)\/$/);
      if (localPage && !contexts.has(localPage[1])) contexts.set(localPage[1], parents);
    }
  }
  return contexts;
}

export function renderProjectContext(links) {
  return `<nav class="project-context" aria-label="Место на сайте"><ol role="list">
    ${links.map(({ href, label }, index) => `<li>${index ? '<span aria-hidden="true">/</span>' : ''}${link(href, label)}</li>`).join('\n    ')}
  </ol></nav>`;
}

export function renderProjectWorks(project, useHeadings = false) {
  return '<ul class="project-examples" role="list">' + project.works.map(work => {
    const meta = [work.date && eventDate({start: work.date}), work.source && escape(work.source)].filter(Boolean);
    const title = link(work.href || project.href, work.title);
    return `<li>${meta.length ? '<p class="home-meta">' + meta.join(' · ') + '</p>' : ''}
      ${useHeadings ? '<h3>' + title + '</h3>' : title}
      ${work.text ? '<p>' + escape(work.text) + '</p>' : ''}</li>`;
  }).join('') + '</ul>';
}

function gatheringEditions(projectId, events) {
  return events.filter(event => event.projectId && event.projectId === projectId).sort((a, b) => b.start.localeCompare(a.start));
}

export function festivalPhoto(photo, className, priority = false) {
  if (!photo) return '';
  return `<figure class="${className}" style="--fest-photo-width:${photo.width}px;--fest-photo-ratio:${photo.width / photo.height}">
    <img src="@@ROOT@@${escape(photo.file)}" width="${photo.width}" height="${photo.height}" alt="${escape(photo.alt)}" ${priority ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
    ${photo.caption ? `<figcaption class="home-meta">${escape(photo.caption)}</figcaption>` : ''}
  </figure>`;
}

export function renderFestivalEditions(events) {
  const today = moscowDay(new Date());
  const past = gatheringEditions('a-fest', events)
    .filter(edition => isScheduledEvent(edition) && (edition.end || edition.start) < today);
  const years = past.map(edition => link('#' + edition.id, edition.start.slice(0, 4))).join('\n');
  const articles = past.map(edition => {
    const year = edition.start.slice(0, 4);
    const archive = edition.festivalArchive;
    const story = festivalEditionLink(edition);
    const reading = (edition.links || []).filter(item => item !== story)
      .map(({ url, label, shortLabel }) => `<li>${link(url, shortLabel || label)}</li>`);
    return `<article class="fest-edition" aria-labelledby="${escape(edition.id)}">
      <div class="fest-edition-opening">
        <header class="fest-edition-heading">
          <h3 id="${escape(edition.id)}" tabindex="-1">A–Fest ${year}</h3>
          <p class="home-meta">${eventDate(edition)} · ${escape(edition.venue)}</p>
          <p class="fest-edition-summary">${escape(edition.summary)}</p>
          ${story ? `<div class="home-links fest-links">${link(story.url, story.label)}</div>` : ''}
        </header>
        ${festivalPhoto(edition.photos?.[0], 'fest-edition-photo photo-natural-width')}
        ${archive ? `<div class="fest-edition-copy">
          <h4>${escape(archive.exhibition.title)}</h4><p>${escape(archive.exhibition.text)}</p>
        </div>` : ''}
      </div>
      ${archive ? `<div class="fest-edition-feature">
        <div class="fest-edition-copy">
          <h4>${escape(archive.work.title)}</h4><p>${escape(archive.work.text)}</p>
        </div>
        ${festivalPhoto(archive.work.photo, 'fest-work-photo photo-natural-width')}
        <div class="fest-edition-program">
          <h4>${escape(archive.program.title)}</h4><p>${escape(archive.program.text)}</p>
        </div>
      </div>` : ''}
      <div class="fest-edition-end">
        ${archive ? `<h4>Книга и итоги</h4>` : ''}
        <div class="fest-edition-notes">
          ${edition.detail ? `<p>${escape(edition.detail)}</p>` : ''}
          ${archive ? `<p>${escape(archive.publication)}</p>` : ''}
          ${reading.length ? `<ul class="fest-materials" role="list" aria-label="Материалы A–Fest ${year}">${reading.join('')}</ul>` : ''}
        </div>
      </div>
    </article>`;
  }).join('\n');
  return (past.length > 1 ? `<nav class="home-links fest-links fest-years" aria-label="Годы фестиваля">${years}</nav>` : '') + articles;
}

function photoFigure(photo, caption, sizes) {
  const sources = photo.large ? `srcset="@@ROOT@@${escape(photo.src)} ${photo.width}w, @@ROOT@@${escape(photo.large)} ${photo.largeWidth}w"` : '';
  return `<figure style="--photo-ratio: ${photo.width} / ${photo.height}">
    <img src="@@ROOT@@${escape(photo.src)}" ${sources ? sources + ' sizes="' + sizes + '"' : ''}
      width="${photo.width}" height="${photo.height}" alt="${escape(photo.alt)}" loading="lazy" decoding="async">
    <figcaption>${caption}</figcaption>
  </figure>`;
}

function portfolioFigure({studio, href, text, photo}) {
  const title = link(href, studio, photo.href ? '' : 'project-photo-link');
  const subject = photo.href ? link(photo.href, photo.caption, 'project-photo-link') : escape(photo.caption);
  const date = photo.published ? `<p class="home-meta">Telegram A–House · ${eventDate({start: photo.published})}</p>` : '';
  return photoFigure(photo, `<h4>${title}</h4><p class="project-photo-subject">${subject}</p>${date}<p class="project-figure-summary">${escape(text)}</p>`,
    '(min-width: 52rem) min(28vw, 25rem), (min-width: 36rem) 44vw, 90vw');
}

function newsFigure({photo, story}) {
  const title = link(story.href, story.title, 'project-photo-link');
  return photoFigure(photo, `<p class="home-meta">${escape(photo.caption)}</p><h3>${title}</h3><p class="project-figure-summary">${escape(story.text)}</p>`,
    '(min-width: 52rem) min(54vw, 47rem), 90vw');
}

function projectFeature(project) {
  const bookmark = escape(project.bookmark);
  const news = project.overview === 'news';
  const overviewLink = `<div class="home-links">${link(project.href, project.overviewLinkLabel)}</div>`;
  const { portfolios, specialties } = project.feature;
  const images = portfolios
    ? `<div class="home-project-portfolios">${portfolios.map(portfolioFigure).join('')}</div>`
    : newsFigure(project.feature);
  const categories = specialties ? `<div class="project-specialties"><h4>Найти команду</h4><ul role="list">${specialties.map(item => '<li>' + link(item.href, item.title) + '</li>').join('')}</ul></div>` : '';
  return `<article class="home-project-feature editorial-pair project-${escape(project.overview)}" aria-labelledby="${bookmark}">
    ${news ? `<h2 id="${bookmark}" class="editorial-pair-title">${escape(project.name)}</h2>`
      : `<h3 id="${bookmark}" class="editorial-pair-title">${escape(project.name)}</h3>`}
    <div class="project-intro"><p>${escape(project.description)}</p>${news ? '' : overviewLink}</div>
    ${categories}
    ${images}
    <div class="home-project-feature-copy">${renderProjectWorks(project, news)}${news ? overviewLink : ''}</div>
  </article>`;
}

export function renderHomeProjects(projects, events, group) {
  const entries = projects.filter(project => project.overview === group);
  if (group === 'gatherings') {
    return entries.map(project => {
      const bookmark = project.id ? ` id="${escape(project.id)}" tabindex="-1"` : '';
      const editions = gatheringEditions(project.id, events);
      const overview = project.overviewLinkLabel ? `<div class="home-links">${link(project.href, project.overviewLinkLabel)}</div>` : '';
      const items = (overview ? editions.slice(0, 1) : editions).map(event => {
        const links = event.links || [];
        const primary = festivalEditionLink(event) ?? links.find(item => item.role === 'edition-site');
        const sources = [primary, ...links.filter(item => item.role === 'recap')].filter(Boolean);
        const actions = sources.length ? sources.map(item => link(item.url, item.label)).join('\n')
          : link(eventDestination(event, '@@ROOT@@calendar/'), event.title);
        const text = event.detail || event.summary;
        return `<li><p class="home-meta">${eventDate(event)}</p>
          ${text ? '<p>' + escape(text) + '</p>' : ''}<div class="home-links">${actions}</div></li>`;
      }).join('\n');
      return `<article class="home-gathering"><h3${bookmark}>${escape(project.name)}</h3>
        <p>${escape(project.description)}</p>${items ? '<ul role="list">' + items + '</ul>' : ''}${overview}</article>`;
    }).join('\n');
  }
  return entries.map(project => {
    if (group === 'news') {
      const [cover] = journalStories;
      const { image } = cover;
      return projectFeature({ ...project, feature: {
        story: { title: cover.title, href: '@@ROOT@@news/' + cover.slug + '/', text: cover.lead },
        photo: { src: image.small, width: image.smallWidth, height: image.height * image.smallWidth / image.width,
          large: image.file, largeWidth: image.width, alt: image.alt, caption: image.credit }
      } });
    }
    if (project.feature) return projectFeature(project);
    if (group === 'community') {
      return `<article class="home-community-project"${project.bookmark ? ' id="' + escape(project.bookmark) + '"' : ''}><h3${project.legacyBookmark ? ' id="' + escape(project.legacyBookmark) + '"' : ''}>${escape(project.name)}</h3>
        <p>${escape(project.description)}</p>
        <div class="home-links">${link(project.href, project.overviewLinkLabel)}</div>
        ${renderProjectWorks(project)}</article>`;
    }
    const distinct = project.works.some(work => work.href && work.href !== project.href);
    return `<article class="home-edition-brief"><h3>${distinct ? link(project.href, project.name) : escape(project.name)}</h3>
      ${renderProjectWorks(project)}</article>`;
  }).join('\n');
}
