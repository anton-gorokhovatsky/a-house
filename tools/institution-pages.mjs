import { forumPage, institutionPages } from '../src/data/institution-pages.mjs';
import { eventDate } from './calendar.mjs';
import { renderJobListings } from './jobs.mjs';

const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const link = ({ label, href }) => `<a href="${escape(href)}">${escape(label)}</a>`;

function links(items) {
  return items?.length ? '<ul class="home-links institution-links" role="list">' +
    items.map(item => '<li>' + link(item) + '</li>').join('') + '</ul>' : '';
}

function image(photo, first = false) {
  const responsive = photo.small ? ` srcset="@@ROOT@@media/${escape(photo.small)} 800w, @@ROOT@@media/${escape(photo.file)} ${photo.width}w" sizes="(max-width: 48em) 90vw, ${first ? '50vw' : '34vw'}"` : '';
  return `<img src="@@ROOT@@media/${escape(photo.small || photo.file)}"${responsive} width="${photo.width}" height="${photo.height}" alt="${escape(photo.alt || '')}" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

function figure(photo, first = false) {
  return `<figure>${image(photo, first)}${photo.caption ? '<figcaption>' + escape(photo.caption) + '</figcaption>' : ''}</figure>`;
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

function sectionContent(section, jobCatalog) {
  const opening = section.opening ? `<p>${escape(section.opening.text)}</p>` : '';
  const media = section.opening?.photo ? `<div class="institution-photos photo-natural-width">${figure(section.opening.photo)}</div>` : '';
  const paragraphs = (section.paragraphs || []).map(text => '<p>' + escape(text) + '</p>').join('\n');
  const figures = section.figures ? '<ul class="institution-figures" role="list">' + section.figures.map(figure =>
    `<li><strong>${escape(figure.value)}</strong><span>${escape(figure.label)}</span></li>`
  ).join('') + '</ul>' : '';
  const entriesId = escape(section.id) + '-entries';
  const entriesHeading = section.entriesTitle ? `<h3 class="institution-entries-title" id="${entriesId}">${escape(section.entriesTitle)}</h3>` : '';
  const entriesIntro = section.entriesIntro ? `<p class="institution-entries-intro">${escape(section.entriesIntro)}</p>` : '';
  const entriesClosing = section.entriesClosing ? `<p>${escape(section.entriesClosing)}</p>` : '';
  const items = section.entries ? entriesHeading + entriesIntro + `<dl class="institution-entries"${entriesHeading ? ` aria-labelledby="${entriesId}"` : ''}>` + section.entries.map(entry =>
    '<div><dt' + (entry.id ? ' id="' + escape(entry.id) + '"' : '') + '>' + (entry.href ? link({ href: entry.href, label: entry.title }) : escape(entry.title)) + '</dt><dd>' + escape(entry.text).replaceAll('\n', '<br>') + links(entry.links) + '</dd></div>'
  ).join('\n') + '</dl>' + entriesClosing : '';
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
  const jobs = section.jobs ? '<div class="home-jobs">' + renderJobListings(jobCatalog, 3) + '</div>' : '';
  return opening + paragraphs + figures + program + items + formats + people + jobs + links(section.links) + media + photos + video;
}

function sectionHeading(section) {
  const id = escape(section.id) + '-title';
  const hasFormats = Boolean(section.formats?.length);
  const sticky = section.people || hasFormats ? '' : ' class="sticky-section-heading"';
  const heading = `<h2 id="${id}"${sticky}>${escape(section.title)}</h2>`;
  if (!hasFormats) return heading;
  const bookmarks = section.formats.map(format => '<li>' + link({ label: format.title, href: '#' + format.id }) + '</li>').join('');
  return `<div class="institution-formats-index sticky-section-heading">${heading}
    <nav class="section-contents" aria-labelledby="${id}"><ul role="list">${bookmarks}</ul></nav></div>`;
}

export function isInstitutionPage(slug) {
  return slug === 'a-forum' || Object.hasOwn(institutionPages, slug);
}

export function renderInstitutionPage(slug, firstForum, jobCatalog) {
  const page = slug === 'a-forum' ? forumPage(firstForum) : institutionPages[slug];
  const title = escape(page.title)
    .replace('предпринимателя', '<span class="wrap-group">пред&shy;при&shy;ни&shy;ма&shy;те&shy;ля</span>')
    .replace('Сотрудничество', 'Сотруд&shy;ничество');
  const openingLinks = page.photoAfterLead && page.links?.length && page.links.every(item => item.href.startsWith('#'))
    ? `<nav class="section-contents" aria-label="На этой странице"><ul role="list">${page.links.map(item => '<li>' + link(item) + '</li>').join('')}</ul></nav>`
    : links(page.links);
  const openingDetails = (page.intro ? '<p>' + escape(page.intro) + '</p>' : '') + openingLinks;
  const sections = page.sections.map(section => `
    <section class="institution-section${section.people ? ' institution-section-people' : ''}${section.formats ? ' institution-section-formats' : ''}" id="${escape(section.id)}" aria-labelledby="${escape(section.id)}-title">
      ${sectionHeading(section)}
      <div class="institution-copy">${sectionContent(section, jobCatalog)}</div>
    </section>`).join('\n');
  return `<div id="allrecords" class="t-records home-page">
    <!-- EDITORIAL HEADER -->
    <main id="site-content" tabindex="-1" class="home-editorial institution-page" data-restore-fragment>
      <header class="institution-opening${page.photo ? ' institution-opening-photo editorial-pair' : ''}${page.photoAfterLead ? ' institution-photo-after-lead' : ''}">
        <div class="institution-intro">
          <h1 class="editorial-pair-title section-title">${title}</h1>
          <p class="section-lead institution-lead">${escape(page.lead).replace('предпринимателей', 'пред&shy;при&shy;ни&shy;ма&shy;те&shy;лей')}</p>
          ${page.event ? `<p class="home-meta">${eventDate(page.event)} · ${escape(page.event.venue)}</p>` : ''}
          ${page.photoAfterLead ? '' : openingDetails}
        </div>
        ${page.photo ? figure(page.photo, true) : ''}
        ${page.photoAfterLead ? `<div class="institution-opening-details">${openingDetails}</div>` : ''}
      </header>
      ${sections}
    </main>
    <!-- FOOTER -->
  </div>`;
}
