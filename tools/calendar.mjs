import { compareEventStarts, compareUpcomingEvents, moscowDay } from '../src/js/schedule-dates.js';
import { eventFormats, eventTopics } from '../src/data/calendar-taxonomy.mjs';
import { venues } from '../src/data/institution-pages.mjs';

const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
export const moscowBusinessProgramUrl = 'https://ahouseproject.com/moscow_business#program';

function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function eventAddress(event, addressHtml) {
  if (!event.venueMap || !addressHtml) return addressHtml;
  return '<a class="home-venue-link" href="' + escape(event.venueMap) + '">' + addressHtml +
    '<span class="screen-reader-only"> на Яндекс Картах</span></a>';
}

function venueLine(event) {
  return [escape(event.venue || ''), eventAddress(event, escape(event.address || ''))].filter(Boolean).join(', ');
}

export function bookingLabel(event) {
  const price = event.price ? ' — <span class="home-event-amount">' + escape(event.price) + '</span>' : '';
  return escape(event.booking.label) + price;
}

export function isScheduledEvent(event) {
  return event.listing !== 'unconfirmed';
}

export function eventDate({ start, end = start }) {
  const full = day => dateFormat.format(new Date(day + 'T12:00:00Z'));
  const year = day => day.slice(0, 4);
  const time = (date, label, withYear = false) => '<time datetime="' + escape(date) + '">' + escape(label) +
    (withYear ? ' <wbr>' + escape(year(date)) : '') + '</time>';
  if (start === end) return time(start, full(start), true);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  const first = sameMonth ? String(Number(start.slice(-2))) : full(start);
  return time(start, first, year(start) !== year(end)) + (sameMonth ? '–' : ' — ') + time(end, full(end), true);
}

export function scheduleAttributes({ start, end = start, time = '', kind = '', format }) {
  return `data-start="${escape(start)}" data-end="${escape(end)}" data-time="${escape(time)}" data-kind="${escape(eventFormats[format] || kind)}"`;
}

export function scheduleDate(event, absolute) {
  return `<span data-absolute-date>${absolute}</span><time data-relative-date datetime="${escape(event.end || event.start)}" hidden></time>`;
}

function eventPageLink(event) {
  return event.links?.find(link => link.role === 'event-page');
}

export function eventDestination(event, calendar) {
  return eventPageLink(event)?.url || calendar + event.id + '/';
}

export function routesWithEvents(routes, events) {
  const calendar = routes.find(page => page.slug === 'calendar');
  const pages = [];
  const ids = new Set();
  for (const event of events) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(event.id) || ids.has(event.id)) {
      throw new Error('Invalid or repeated event ID: ' + event.id);
    }
    if (!Object.hasOwn(eventFormats, event.format)) {
      throw new Error('Unknown calendar format for ' + event.id + ': ' + event.format);
    }
    if (!Array.isArray(event.topics) || !event.topics.length ||
        event.topics.some(topic => !Object.hasOwn(eventTopics, topic)) ||
        new Set(event.topics).size !== event.topics.length) {
      throw new Error('Invalid calendar topics for ' + event.id);
    }
    ids.add(event.id);
    if (!eventPageLink(event)) {
      pages.push({ ...calendar, slug: calendar.slug + '/' + event.id, event,
        title: event.title + ' — A–House', description: event.summary });
    }
  }
  return [...routes, ...pages];
}

function renderSelect(key, label, all, labels = {}, values = []) {
  const options = Object.entries(labels).filter(([id]) => values.includes(id))
    .map(([id, name]) => '<option value="' + escape(id) + '">' + escape(name) + '</option>').join('');
  return '<select data-calendar-' + key + ' aria-label="' + label + '"><option value="">' + all + '</option>' + options + '</select>';
}

function eventFormatLabel(event) {
  return [eventFormats[event.format], event.programme].filter(Boolean).join(' · ');
}

function renderFilters(calendar, scheduled) {
  const places = Object.entries(venues).map(([id, venue]) =>
    `<a href="${calendar}?venue=${encodeURIComponent(id)}" data-calendar-venue="${escape(id)}">${escape(venue.name)}</a>`
  ).join('\n      ');

  return `<aside id="calendar-filters" aria-label="Фильтры календаря" tabindex="-1" hidden>
    <nav class="calendar-audience" aria-label="Для кого">
      <a href="${calendar}" data-calendar-audience="" aria-current="true">Все события</a>
      <a href="${calendar}?audience=kids" data-calendar-audience="kids" class="calendar-kids">Для детей</a>
    </nav>
    <nav class="calendar-venues" aria-label="Площадка события">
      <a href="${calendar}" data-calendar-venue="" aria-current="true">Все площадки</a>
      <div class="calendar-venue-options">${places}</div>
    </nav>
    <div class="calendar-filter-selects calendar-taxonomy" role="group" aria-label="Формат и тема">
      <div class="calendar-select-field">
        ${renderSelect('format', 'Формат', 'Все форматы', eventFormats, scheduled.map(event => event.format))}
      </div>
      <div class="calendar-select-field">
        ${renderSelect('topic', 'Тема', 'Все темы', eventTopics, scheduled.flatMap(event => event.topics))}
      </div>
    </div>
    <div class="calendar-filter-selects calendar-period" role="group" aria-label="Период событий">
      <div class="calendar-select-field">${renderSelect('year', 'Год', 'Все годы')}</div>
      <div class="calendar-select-field" data-calendar-month-field hidden>
        ${renderSelect('month', 'Месяц', 'Все месяцы')}
      </div>
    </div>
    <span data-calendar-count class="calendar-sr" role="status"></span>
  </aside>`;
}

function renderEvent(event, calendar, today) {
  const scheduled = isScheduledEvent(event);
  const name = escape(event.title);
  const format = eventFormatLabel(event);
  const time = event.time ? '<time class="calendar-time" datetime="' + escape(event.start + 'T' + event.time + '+03:00') + '">' + escape(event.time) + '</time>' : '';
  const children = event.audience === 'kids'
    ? '<span class="calendar-kids">Для детей' + (event.age ? ' · ' + escape(event.age) : '') + '</span>' : '';
  const venue = venueLine(event);
  const destination = eventDestination(event, calendar);
  const links = (event.links || []).filter(link => link.url !== destination).map(link =>
    '<a href="' + escape(link.url) + '"' + (link.url === event.booking?.url ? ' data-booking-source' : '') + '>' + escape(link.label) + '</a>'
  );
  if (event.booking) links.unshift('<a data-calendar-booking href="' + escape(event.booking.url) + '" hidden>' + bookingLabel(event) + '</a>');
  const admission = event.booking ? '' : [event.access, event.price].filter(Boolean).map(escape).join(' · ');
  return `<article class="calendar-event" id="${escape(event.id)}" ${scheduled ? 'data-calendar-event' : 'data-calendar-notice'} ${scheduleAttributes(event)} data-format="${escape(event.format)}" data-topics="${escape(event.topics.join(' '))}" data-audience="${escape(event.audience || '')}" data-venue="${escape(event.venueId || '')}" tabindex="-1" aria-labelledby="${escape(event.id)}-title">
    <div class="calendar-date">${scheduled ? scheduleDate(event, eventDate(event) + time) : 'Дата не подтверждена'}</div>
    <div class="calendar-event-copy">
      <div class="calendar-event-meta">${format ? '<span>' + escape(format) + '</span>' : ''}${children}</div>
      <h3 id="${escape(event.id)}-title"><a href="${escape(destination)}"${eventPageLink(event) ? '' : ' referrerpolicy="same-origin"'}>${name}</a></h3>
      ${venue ? '<p class="calendar-venue">' + venue + '</p>' : ''}
      ${event.summary ? '<p class="calendar-description">' + escape(event.summary) + '</p>' : ''}
      ${admission ? '<p data-calendar-admission' + ((event.end || event.start) < today ? ' hidden' : '') + '>' + admission + '</p>' : ''}<div class="calendar-event-links">${links.join('')}</div>
    </div>
  </article>`;
}

export function renderEventPage(event, base, now = new Date()) {
  const scheduled = isScheduledEvent(event);
  const end = event.end || event.start;
  const past = end < moscowDay(now);
  const calendar = base + 'calendar/';
  const venue = venueLine(event);
  const clock = event.time ? ' <time datetime="' + escape(event.start + 'T' + event.time + ':00+03:00') + '">' +
    escape(event.time) + (event.endTime ? '–' + escape(event.endTime) : '') + '</time>' : '';
  const audience = event.audience === 'kids' ? '<span class="calendar-kids">Для детей' +
    (event.age ? ' · ' + escape(event.age) : '') + '</span>' : '';
  const photos = event.photos?.map(photo => '<img src="' + escape(base + photo.file) + '" alt="' + escape(photo.alt) +
    '" width="' + escape(photo.width) + '" height="' + escape(photo.height) + '" loading="lazy">').join('');
  const report = photos && event.links?.find(link => link.role === 'report');
  const paragraphs = event.paragraphs?.length ? event.paragraphs : [event.summary, event.detail].filter(Boolean);
  const reference = link => '<a href="' + escape(link.url) + '">' + escape(link.label) + '</a>';
  const links = (event.links || []).filter(link => link !== report && link.url !== event.booking?.url).map(reference);
  if (event.moscowBusiness) links.unshift(reference({ url: moscowBusinessProgramUrl, label: 'Программа «Бизнес Москвы»' }));
  const access = [];
  if (event.price && !event.booking) access.push('<p class="event-price">' + escape(event.price) + '</p>');
  if (event.access) access.push('<p>' + escape(event.access) + '</p>');
  if (event.booking) access.push('<a class="home-action" href="' + escape(event.booking.url) + '">' + bookingLabel(event) + '</a>');
  const fallback = !past && access.length
    ? '<noscript>' + access.join('') + '</noscript>' : '';
  return `<article class="event-article" data-event-detail data-end="${escape(end)}">
    <a class="event-calendar-link" data-event-calendar href="${escape(calendar + '#' + event.id)}">Календарь событий</a>
    <header class="event-opening">
      <p class="event-kind"><span>${escape(eventFormatLabel(event))}</span>${audience}</p>
      <h1>${escape(event.title)}</h1>
    </header>
    <div class="event-body">
      <div class="event-when">
        <p class="event-date">${scheduled ? eventDate(event) + clock : 'Дата не подтверждена'}</p>
        <p class="event-venue">${venue}</p>
        ${scheduled ? '<p class="event-ended" data-event-ended' + (past ? '' : ' hidden') + '>Событие завершилось</p>' : ''}
        ${access.length ? '<div class="event-admission" data-event-admission hidden>' + access.join('') + '</div>' : ''}
        ${fallback}
      </div>
      <div class="event-story">
        ${paragraphs.map((paragraph, index) => '<p' + (index ? '' : ' class="event-summary"') + '>' + escape(paragraph) + '</p>').join('\n        ')}
        ${links.length ? '<div class="event-reading">' + links.join('') + '</div>' : ''}
      </div>
    </div>
    ${photos ? '<figure class="event-photos"><div>' + photos + '</div>' + (report ? '<figcaption>' + reference(report) + '</figcaption>' : '') + '</figure>' : ''}
  </article>`;
}

export function renderCalendar(events, base, now = new Date()) {
  const calendar = escape(base) + 'calendar/';
  const today = moscowDay(now);
  const scheduled = events.filter(isScheduledEvent);
  const notices = events.filter(event => !isScheduledEvent(event));
  const current = scheduled.filter(event => (event.end || event.start) >= today)
    .sort((a, b) => compareUpcomingEvents(a, b, today));
  const past = scheduled.filter(event => (event.end || event.start) < today).sort((a, b) =>
    (b.end || b.start).localeCompare(a.end || a.start) || compareEventStarts(b, a)
  );
  const entries = list => list.map(event => renderEvent(event, calendar, today)).join('\n');
  return `<header class="calendar-opening">
    <h1 class="section-title">Календарь событий</h1>
    <nav class="calendar-entry-links" aria-label="Разделы календаря">
      <a class="calendar-results-shortcut" href="#calendar-results">К списку событий</a>
      <a href="${calendar}#past" data-jump-past${past.length ? '' : ' hidden'}>Весь архив событий</a>
    </nav>
  </header>
  <div class="calendar-layout" data-calendar>
    ${renderFilters(calendar, scheduled)}
    <div class="calendar-stream" id="calendar-results" tabindex="-1">
      ${entries(notices)}
      <div data-calendar-empty hidden><p data-empty-message></p><a href="${calendar}" data-calendar-reset>Сбросить фильтры</a></div>
      <section id="upcoming" aria-labelledby="calendar-upcoming-heading" tabindex="-1">
        <h2 id="calendar-upcoming-heading">Сейчас и скоро</h2>
        <div class="calendar-selection" data-period-selection hidden>
          <span data-selected-period></span>
          <a href="${calendar}" data-calendar-clear-period>Сбросить период</a>
        </div>
        <p data-no-upcoming${current.length ? ' hidden' : ''}>Новые даты пока не объявлены.</p>
        <div class="calendar-list" data-upcoming-list>${entries(current)}</div>
      </section>
      <section id="past" aria-labelledby="calendar-past-heading" tabindex="-1"${past.length ? '' : ' hidden'}>
        <div class="calendar-past-heading">
          <h2 id="calendar-past-heading">Прошедшие события</h2>
          <div class="calendar-archive-tools" data-archive-tools hidden>
            <a href="#calendar-filters" data-jump-filters>К фильтрам</a>
            <a href="${calendar}?audience=kids" class="calendar-kids" data-family-shortcut>Для детей</a>
          </div>
        </div>
        <p class="calendar-archive-empty" data-archive-empty hidden>По выбранным фильтрам в архиве нет событий.</p>
        <div class="calendar-list" data-past-list>${entries(past)}</div>
      </section>
      <a class="calendar-family-source" data-family-source href="https://t.me/ahousekids" hidden>Канал A–Kids в Telegram</a>
    </div>
  </div>`;
}
