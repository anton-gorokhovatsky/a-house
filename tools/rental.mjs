import { readFile } from 'node:fs/promises';
import { venues } from '../src/data/institution-pages.mjs';
import { houseRental } from '../src/data/rental-house.mjs';
import { entrepreneurRental } from '../src/data/rental-entrepreneur.mjs';
import { pdfMetadata, renderPrintFileLink } from './archive.mjs';

const houses = [houseRental, entrepreneurRental];
const requestForm = await readFile(new URL('../src/partials/rental-request.html', import.meta.url), 'utf8');
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const overview = '@@ROOT@@rent/';
const roomListTitle = 'Пространства и оборудование';

function image(photo, first = false) {
  return `<img src="@@ROOT@@media/${escape(photo.file)}" width="${photo.width}" height="${photo.height}" alt="${escape(photo.alt)}" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

function housePreview(house, index) {
  const { name, address } = venues[house.id];
  const room = house.rooms[0];
  const href = overview + house.id + '/';
  const titleId = 'preview-' + house.id;
  return `<article class="rental-house-preview">
    <a class="rental-house-link editorial-card-link" href="${href}" aria-labelledby="${titleId}">
      <figure>${image(room.photo, index === 0)}<figcaption>${escape([room.title, room.photo.credit].filter(Boolean).join(' · '))}</figcaption></figure>
      <h2 class="editorial-card-title" id="${titleId}">${escape(name)}</h2>
    </a>
    <p class="home-meta">${escape(address)}</p>
    <p>${escape(house.intro)}</p>
  </article>`;
}

function rentalOverview() {
  const options = houses.map(house => `<optgroup label="${escape(venues[house.id].name)}" data-email="${escape(house.email)}">
    ${house.rooms.map(room => `<option value="${house.id}/${room.id}"${room.capacity ? ' data-capacity="' + room.capacity + '"' : ''}${room.eligibility ? ' data-eligibility="' + escape(room.eligibility) + '"' : ''}>${escape(room.title)}</option>`).join('\n')}
  </optgroup>`).join('\n');
  const contacts = houses.map(house => `<a href="mailto:${escape(house.email)}">${escape(venues[house.id].name)} · ${escape(house.email)}</a>`).join(' ');
  return `<header class="rental-opening">
    <a class="rental-parent" href="@@ROOT@@partnership/#rent">Сотрудничество</a>
    <h1 class="section-title">Аренда пространств</h1>
    <p class="section-lead">В двух московских Домах проходят лекции, рабочие встречи и ужины. Посмотрите фотографии, оснащение и условия аренды или сразу <a href="#request">запросите дату</a>.</p>
  </header>
  <div class="rental-houses">${houses.map(housePreview).join('\n')}</div>
  ${requestForm.replace('{{rentalOptions}}', () => options).replace('{{rentalContacts}}', () => contacts)}`;
}

function roomEntry(house, room, index) {
  const id = escape(room.id);
  const href = `${overview}?space=${house.id}/${id}#request`;
  return `<article class="rental-room" id="${id}" aria-labelledby="${id}-title">
    <figure>${image(room.photo, index === 0)}${room.photo.credit ? '<figcaption>' + escape(room.photo.credit) + '</figcaption>' : ''}</figure>
    <div class="rental-room-copy">
      <h3 id="${id}-title">${escape(room.title)}</h3>
      ${room.capacity ? '<p class="rental-capacity">До ' + room.capacity + ' гостей</p>' : ''}
      <p>${escape(room.summary)}</p>
      ${room.eligibility ? '<p>' + escape(room.eligibility) + '</p>' : ''}
      ${room.equipment ? '<p>' + escape(room.equipment) + '</p>' : ''}
      <div class="home-links">
        <a href="${href}">Запросить дату<span class="screen-reader-only"> · ${escape(room.title)}</span></a>
        ${house.id === 'entrepreneur' ? '<a href="' + escape(room.source) + '">Бронирование на сайте Дома<span class="screen-reader-only"> · ' + escape(room.title) + '</span></a>' : ''}
      </div>
    </div>
  </article>`;
}

async function houseDetails(house, fileSize) {
  const venue = venues[house.id];
  const rules = await Promise.all(house.rules.map(async rule => {
    if (rule.href.startsWith('@@ROOT@@media/') && rule.href.endsWith('.pdf')) {
      const size = await fileSize(rule.href.slice('@@ROOT@@media/'.length));
      return renderPrintFileLink(rule.href, rule.label, pdfMetadata(size), '', { download: rule.download });
    }
    return `<a href="${escape(rule.href)}">${escape(rule.label)}</a>`;
  }));
  return `<header class="rental-opening">
    <a class="rental-parent" href="${overview}">Аренда пространств</a>
    <h1 class="section-title">${escape(venue.name)}</h1>
    <p class="home-meta"><a href="${escape(venue.map)}">${escape(venue.address)}</a></p>
    <p>${escape(house.intro)}</p>
    <nav class="section-contents" aria-label="Разделы страницы"><a href="#rooms">${roomListTitle}</a><a href="#terms">Условия аренды</a></nav>
  </header>
  <section id="rooms" class="rental-rooms" tabindex="-1" aria-labelledby="rooms-title">
    <h2 id="rooms-title">${roomListTitle}</h2>
    <div class="rental-room-list">${house.rooms.map((room, i) => roomEntry(house, room, i)).join('\n')}</div>
  </section>
  <section class="rental-terms" id="terms" tabindex="-1" aria-labelledby="terms-title">
    <h2 id="terms-title" class="sticky-section-heading">Условия аренды</h2>
    <div><p>${escape(house.seating)}</p><p>${escape(house.services)}</p><p>${escape(house.booking)}</p>
      <div class="home-links rental-rules">${rules.join(' ')}</div>
    </div>
  </section>`;
}

export async function renderRentalPage(view, fileSize) {
  const content = view === 'overview' ? rentalOverview() : await houseDetails(houses.find(house => house.id === view), fileSize);
  return `<main id="site-content" class="home-editorial rental-page" tabindex="-1" data-restore-fragment>${content}</main>`;
}
