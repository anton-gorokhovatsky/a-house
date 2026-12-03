import { forumPage, institutionPages } from '../src/data/institution-pages.mjs';
import { eventDate } from './calendar.mjs';

const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const link = ({ label, href }) => `<a href="${escape(href)}">${escape(label)}</a>`;

function links(items) {
  return items?.length ? '<ul class="institution-links" role="list">' +
    items.map(item => '<li>' + link(item) + '</li>').join('') + '</ul>' : '';
}

function image(photo, first = false) {
  return `<img src="@@ROOT@@media/${escape(photo.file)}" width="${photo.width}" height="${photo.height}" alt="${escape(photo.alt || '')}" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

function figure(photo, first = false) {
  return `<figure>${image(photo, first)}${photo.caption ? '<figcaption>' + escape(photo.caption) + '</figcaption>' : ''}</figure>`;
}

function openingMedia(opening, sectionId) {
  const photo = `<div class="institution-photos photo-natural-width">${figure(opening.photo)}</div>`;
  const clip = opening.clip;
  if (!clip) return photo;
  const videoId = escape(sectionId) + '-video';
  return `<div class="institution-conversation-media">${photo}
    <figure class="institution-clip" data-video-note>
      <div class="institution-clip-player">
        <video id="${videoId}" width="640" height="640" controls playsinline preload="none" poster="@@ROOT@@media/${escape(clip.poster)}" src="@@ROOT@@media/${escape(clip.file)}" aria-labelledby="${videoId}-caption" aria-describedby="${videoId}-description"></video>
        <button type="button" aria-controls="${videoId}" aria-describedby="${videoId}-caption ${videoId}-description" hidden><span aria-hidden="true"></span></button>
      </div>
      <figcaption id="${videoId}-caption">${escape(clip.title)}</figcaption>
      <span id="${videoId}-description" hidden>${escape(clip.description)}</span>
      <p class="institution-clip-status" role="status"></p>
    </figure></div>`;
}

function partnershipFormat(format) {
  return `<article class="institution-format${format.photo ? ' institution-format-photo editorial-pair' : ''}">
    <div>
      <h3 class="editorial-pair-title" id="${escape(format.id)}" tabindex="-1">${escape(format.title)}</h3>
      <p>${escape(format.text)}</p>
      ${links(format.links)}
    </div>
    ${format.photo ? figure(format.photo) : ''}
  </article>`;
}

function sectionContent(section) {
  const opening = section.opening ? `<p>${escape(section.opening.text)}</p>` : '';
  const media = section.opening ? openingMedia(section.opening, section.id) : '';
  const paragraphs = (section.paragraphs || []).map(text => '<p>' + escape(text) + '</p>').join('\n');
  const entriesId = escape(section.id) + '-entries';
  const entriesHeading = section.entriesTitle ? `<h3 class="institution-entries-title" id="${entriesId}">${escape(section.entriesTitle)}</h3>` : '';
  const items = section.entries ? entriesHeading + `<dl class="institution-entries"${entriesHeading ? ` aria-labelledby="${entriesId}"` : ''}>` + section.entries.map(entry =>
    '<div><dt' + (entry.id ? ' id="' + escape(entry.id) + '"' : '') + '>' + (entry.href ? link({ href: entry.href, label: entry.title }) : escape(entry.title)) + '</dt><dd>' + escape(entry.text) + links(entry.links) + '</dd></div>'
  ).join('\n') + '</dl>' : '';
  const formats = section.formats ? '<div class="institution-formats">' + section.formats.map(partnershipFormat).join('\n') + '</div>' : '';
  const people = section.people ? '<ul class="institution-people" role="list">' + section.people.map(person =>
    `<li class="editorial-pair">${image(person)}<div><h3 class="editorial-pair-title">${escape(person.name)}</h3>${person.role ? '<p>' + escape(person.role).replace(/\(\d{4}–\d{4}\)/g, '<span class="person-years">$&</span>') + '</p>' : ''}</div></li>`
  ).join('\n') + '</ul>' : '';
  const photos = section.photos ? '<div class="institution-photos">' + section.photos.map(photo => figure(photo)).join('') + '</div>' : '';
  const video = section.video ? `<div class="t-video-carier institution-video" data-content-video-url-youtube="${escape(section.video)}" data-video-title="${escape(section.title)}" hidden>
    <img src="@@ROOT@@media/home/about-film.jpg" width="1280" height="720" alt="" loading="lazy"></div>
    <p class="institution-film-status" role="status"></p>
    <a class="institution-film-link" href="https://www.youtube.com/watch?v=${escape(section.video)}">Смотреть фильм на YouTube</a>` : '';
  const program = section.program ? '<!-- VENUE PROGRAM ' + section.program + ' -->' : '';
  return opening + paragraphs + program + items + formats + people + links(section.links) + media + photos + video;
}

function sectionHeading(section) {
  const id = escape(section.id) + '-title';
  const heading = `<h2 id="${id}">${escape(section.title)}</h2>`;
  if (!section.formats?.length) return heading;
  const bookmarks = links(section.formats.map(format => ({ label: format.title, href: '#' + format.id })));
  return `<div class="institution-formats-index">${heading}<nav aria-labelledby="${id}">${bookmarks}</nav></div>`;
}

export function isInstitutionPage(slug) {
  return slug === 'a-forum' || Object.hasOwn(institutionPages, slug);
}

export function renderInstitutionPage(slug, firstForum) {
  const page = slug === 'a-forum' ? forumPage(firstForum) : institutionPages[slug];
  const isMainSection = slug === 'partnership';
  const title = escape(page.title)
    .replace('предпринимателя', '<span class="wrap-group">пред&shy;при&shy;ни&shy;ма&shy;те&shy;ля</span>')
    .replace('Сотрудничество', 'Сотруд&shy;ничество');
  const sections = page.sections.map(section => `
    <section class="institution-section${section.people ? ' institution-section-people' : ''}${section.formats ? ' institution-section-formats' : ''}" id="${escape(section.id)}" aria-labelledby="${escape(section.id)}-title">
      ${sectionHeading(section)}
      <div class="institution-copy">${sectionContent(section)}</div>
    </section>`).join('\n');
  return `<div id="allrecords" class="t-records home-page">
    <!-- EDITORIAL HEADER -->
    <main id="site-content" tabindex="-1" class="home-editorial institution-page" data-restore-fragment>
      <header class="institution-opening${page.photo ? ' institution-opening-photo editorial-pair' : ''}">
        <div class="institution-intro">
          <h1 class="editorial-pair-title${isMainSection ? ' section-title' : ''}">${title}</h1>
          <p class="institution-lead">${escape(page.lead).replace('предпринимателей', 'пред&shy;при&shy;ни&shy;ма&shy;те&shy;лей')}</p>
          ${page.event ? `<p class="home-meta">${eventDate(page.event)} · ${escape(page.event.venue)}</p>` : ''}
          ${page.intro ? '<p>' + escape(page.intro) + '</p>' : ''}
          ${links(page.links)}
        </div>
        ${page.photo ? figure(page.photo, true) : ''}
      </header>
      ${sections}
    </main>
    <!-- FOOTER -->
  </div>`;
}
