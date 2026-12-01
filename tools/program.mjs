import { compareEventStarts, compareUpcomingEvents, moscowDay, selectHomeFeature } from '../src/js/schedule-dates.js';
import { bookingLabel, eventAddress, eventDestination, scheduleAttributes, scheduleDate } from './calendar.mjs';
import { institutionPages } from '../src/data/institution-pages.mjs';

const dates = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function dateLine(event, today) {
  const first = dates.format(new Date(event.start + 'T12:00:00Z'));
  const end = dates.format(new Date(event.end + 'T12:00:00Z'));
  const year = event.end.slice(0, 4);
  const yearText = '<span data-event-year>' + (year === today.slice(0, 4) ? '' : ' ' + year) + '</span>';
  if (event.start === event.end) {
    const time = event.time || '';
    const iso = event.start + (time ? 'T' + time + ':00+03:00' : '');
    return '<time datetime="' + iso + '">' + first + yearText + (time ? ', ' + time : '') + '</time>';
  }
  const sameMonth = event.start.slice(0, 7) === event.end.slice(0, 7);
  const start = sameMonth ? Number(event.start.slice(-2)) : first + (event.start.slice(0, 4) !== year ? ' ' + event.start.slice(0, 4) : '');
  return '<time datetime="' + event.start + '">' + start + '</time>' + (sameMonth ? '–' : ' — ') +
    '<time datetime="' + event.end + '">' + end + yearText + '</time>';
}

function attributes(event, today) {
  return 'id="' + esc(event.id) + '" ' + scheduleAttributes(event) +
    (event.homeCover ? ' data-home-cover="1"' : '') +
    (event.homePriority ? ' data-home-priority="1"' : '') +
    (event.end < today ? ' hidden' : '');
}

const venuePhotos = {
  house: institutionPages.residents.photo,
  entrepreneur: institutionPages.dompredprinimatelya.photo,
  'ММОМА': institutionPages.education.photo
};

function programCover(event, imageSize) {
  const photo = event.homePhoto ?? event.photos?.[0];
  if (photo) return photo;
  if (event.moscowBusiness?.imageAlt) {
    const file = 'media/' + event.moscowBusiness.image;
    const size = imageSize(file);
    if (size) return { file, width: size.width, height: size.height, alt: event.moscowBusiness.imageAlt };
  }
  const venue = venuePhotos[event.venueId || event.shortVenue];
  if (!venue) return;
  const caption = ['Площадка события — ' + event.venue, venue.caption].filter(Boolean).join(' · ');
  return { ...venue, file: 'media/' + venue.file, caption };
}

function eventPhoto(photo, base, featured) {
  if (!photo) return '';
  const source = esc(base + photo.file);
  const responsive = photo.small ? ` srcset="${esc(base + photo.small.file)} ${photo.small.width}w, ${source} ${photo.width}w" sizes="(max-width: 48em) 90vw, min(90vw, 1328px)"` : '';
  const loading = featured ? 'fetchpriority="high"' : 'loading="lazy"';
  const caption = photo.caption ? '<figcaption>' + esc(photo.caption) + '</figcaption>' : '';
  return `<figure class="home-event-photo"><img src="${source}"${responsive} width="${photo.width}" height="${photo.height}" alt="${esc(photo.alt)}" ${loading} decoding="async">${caption}</figure>`;
}

function eventCard(event, today, base, featured) {
  const href = eventDestination(event, base + 'calendar/');
  const heading = event.legacyHeading || event.id + '-home-title';
  const terms = [event.access ? esc(event.access) : '', event.price ? '<span class="home-event-amount">' + esc(event.price) + '</span>' : ''];
  const admission = event.booking
    ? '<a class="home-event-admission" data-event-booking href="' + esc(event.booking.url) + '">' + bookingLabel(event) + '</a>'
    : terms.filter(Boolean).join(' · ');
  return `<article class="home-event" ${attributes(event, today)}>
    <div class="home-event-main">
      <p class="home-meta"><span>${scheduleDate(event, dateLine(event, today))}</span> <span class="home-event-venue">${esc(event.shortVenue || event.venue)}</span></p>
      <div class="home-event-info">
        <h3 id="${esc(heading)}"><a class="home-event-link" href="${esc(href)}">${esc(event.title)}</a></h3>
        <p>${esc(event.summary)}</p>
      </div>
    </div>
    ${event.address ? '<p class="home-detail">' + esc(event.address) + '.</p>' : ''}
    ${admission ? '<p class="home-event-price">' + admission + '</p>' : ''}
    ${eventPhoto(event.homeCover, base, featured)}
  </article>`;
}

function featurePhoto(event, base, featured) {
  if (!event.photos?.length) return '';
  const mobileLead = event.photos.find(photo => photo.mobileLead) || event.photos[0];
  const images = event.photos.map((photo, index) => {
    const classes = [index ? 'home-photo-detail' : '', photo === mobileLead ? 'home-photo-lead' : ''].filter(Boolean);
    const priority = featured && photo === mobileLead ? 'fetchpriority="high"' : 'loading="lazy"';
    return '<img class="' + classes.join(' ') + '" ' + priority + ' src="' + esc(base + photo.file) +
      '" width="' + esc(photo.width) + '" height="' + esc(photo.height) + '" alt="' + esc(photo.alt) + '">';
  }).join('');
  return '<figure class="home-feature-photo"><div class="home-photo-pair">' + images + '</div></figure>';
}

export function renderVenueProgram(events, venue, base, today = moscowDay()) {
  const scheduled = events.filter(event => event.venue === venue && event.end >= today)
    .sort(compareEventStarts);
  const items = scheduled.map(event =>
    `<li data-venue-end="${esc(event.end)}"><span class="home-meta">${dateLine(event, today)}</span>
      <a href="${esc(eventDestination(event, base + 'calendar/'))}">${esc(event.title)}</a></li>`
  ).join('');
  return `<div class="venue-program" data-venue-program><ul role="list">${items}</ul>
    <p data-venue-empty${items ? ' hidden' : ''}>Новые даты пока не объявлены.</p></div>`;
}

export function renderGuideProgramme(events, base, today = moscowDay()) {
  return events.filter(event => event.end >= today).sort(compareEventStarts).map(event =>
    `<div data-guide-event ${scheduleAttributes(event)} hidden>
      <p class="site-guide-meta"><span>${scheduleDate(event, dateLine(event, today))}</span> <span>${esc(event.shortVenue || event.venue)}</span></p>
      <a href="${esc(eventDestination(event, base + 'calendar/'))}">${esc(event.title)}</a>
    </div>`
  ).join('\n');
}

function photoExhibition(spotlight, featureTemplate, base, today, featured) {
  const fields = {
    attrs: attributes(spotlight, today), date: scheduleDate(spotlight, dateLine(spotlight, today)), kind: esc(spotlight.kind),
    title: esc(spotlight.title).replace(/^(.*?\. )(.+)$/, '$1<span>$2</span>'),
    url: esc(eventDestination(spotlight, base + 'calendar/')),
    summary: esc(spotlight.summary),
    detail: spotlight.detail ? '<span class="home-detail"> ' + esc(spotlight.detail) + '</span>' : '',
    access: spotlight.access ? '<p class="home-feature-access">' + esc(spotlight.access) + '</p>' : '',
    place: eventAddress(spotlight, (spotlight.city ? '<span class="home-feature-city">' + esc(spotlight.city) + ', </span>' : '') +
      esc(spotlight.address || spotlight.venue)),
    booking: spotlight.booking ? '<a class="home-action" data-event-booking href="' + esc(spotlight.booking.url) + '">' + bookingLabel(spotlight) + '</a>' : '',
    figure: featurePhoto(spotlight, base, featured)
  };
  return featureTemplate.replace(/\{\{(\w+)\}\}/g, (_, key) => fields[key]);
}

export function renderProgram(events, featureTemplate, base, imageSize, today = moscowDay()) {
  const cards = events.filter(event => event.home || event.end >= today).map(event => ({
    ...event, homeCover: programCover(event, imageSize), homePriority: event.home === 'feature'
  })).sort((a, b) => compareUpcomingEvents(a, b, today));
  const featured = selectHomeFeature(cards, today);
  const renderCard = event => event.id === 'light-of-time'
    ? photoExhibition(event, featureTemplate, base, today, event === featured)
    : eventCard(event, today, base, event === featured);
  return {
    feature: featured ? renderCard(featured) : '',
    cards: cards.filter(event => event !== featured).map(renderCard).join('\n'),
    hasEvents: cards.some(event => event.end >= today)
  };
}
