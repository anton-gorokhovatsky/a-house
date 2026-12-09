import { compareEventStarts, compareUpcomingEvents, moscowDay, updateScheduleDate } from './schedule-dates.js';

(() => {
  const calendar = document.querySelector('[data-calendar]');
  if (!calendar) return;
  const filters = document.getElementById('calendar-filters');
  const period = filters.querySelector('.calendar-period');
  const taxonomy = filters.querySelector('.calendar-taxonomy');
  const formatSelect = taxonomy.querySelector('[data-calendar-format]');
  const topicSelect = taxonomy.querySelector('[data-calendar-topic]');
  const yearSelect = period.querySelector('[data-calendar-year]');
  const monthSelect = period.querySelector('[data-calendar-month]');
  const monthField = period.querySelector('[data-calendar-month-field]');
  const monthFormat = new Intl.DateTimeFormat('ru', { month: 'long', timeZone: 'UTC' });
  const audienceLinks = [...filters.querySelectorAll('[data-calendar-audience]')];
  const venueLinks = [...filters.querySelectorAll('[data-calendar-venue]')];
  const events = [...calendar.querySelectorAll('[data-calendar-event]')];
  const upcomingSection = document.getElementById('upcoming');
  const upcoming = calendar.querySelector('[data-upcoming-list]');
  const past = calendar.querySelector('[data-past-list]');
  const archive = document.getElementById('past');
  const archiveEmpty = archive.querySelector('[data-archive-empty]');
  const empty = calendar.querySelector('[data-calendar-empty]');
  const periodSelection = calendar.querySelector('[data-period-selection]');
  const periodLabel = periodSelection.querySelector('[data-selected-period]');
  const clearPeriod = periodSelection.querySelector('[data-calendar-clear-period]');
  let lastDate;

  function filterURL({ year, month, kids, venue, format, topic }) {
    const url = new URL(location.pathname, location.origin);
    if (month) url.searchParams.set('month', month);
    else if (year) url.searchParams.set('year', year);
    if (kids) url.searchParams.set('audience', 'kids');
    if (venue) url.searchParams.set('venue', venue);
    if (format) url.searchParams.set('format', format);
    if (topic) url.searchParams.set('topic', topic);
    return url;
  }

  function readOption(select, value) {
    return [...select.options].some(option => option.value === value) ? value : '';
  }

  function readSelection(url) {
    const requestedMonth = url.searchParams.get('month') || '';
    const requestedYear = url.searchParams.get('year') || '';
    const requestedVenue = url.searchParams.get('venue');
    const month = /^\d{4}-(?:0[1-9]|1[0-2])$/.test(requestedMonth) ? requestedMonth : '';
    return {
      year: month ? month.slice(0, 4) : (/^\d{4}$/.test(requestedYear) ? requestedYear : ''),
      month,
      kids: url.searchParams.get('audience') === 'kids',
      venue: venueLinks.some(link => link.dataset.calendarVenue === requestedVenue) ? requestedVenue : '',
      format: readOption(formatSelect, url.searchParams.get('format')),
      topic: readOption(topicSelect, url.searchParams.get('topic'))
    };
  }

  function inPeriod(event, key) {
    const width = key.length;
    return !key || (event.dataset.start.slice(0, width) <= key && key <= event.dataset.end.slice(0, width));
  }

  function monthName(month) {
    const name = monthFormat.format(new Date(month + '-01T12:00:00Z'));
    return name[0].toLocaleUpperCase('ru') + name.slice(1);
  }

  function matchesGroup(event, { kids, venue, format, topic }) {
    return (!kids || event.dataset.audience === 'kids') &&
      (!venue || event.dataset.venue === venue) &&
      (!format || event.dataset.format === format) &&
      (!topic || event.dataset.topics.split(' ').includes(topic));
  }

  function syncLink(link, destination, selected) {
    link.href = destination.href;
    if (selected) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }

  function order(list, rows) {
    let next = list.firstElementChild;
    for (const row of rows) {
      if (row === next) next = next.nextElementSibling;
      else list.insertBefore(row, next);
    }
  }

  function setOptions(select, values, active, label = value => value) {
    const options = [...select.options].slice(1);
    if (options.length !== values.length || values.some((value, i) => value !== options[i].value)) {
      select.replaceChildren(select.options[0], ...values.map(value => new Option(label(value), value)));
    }
    select.value = active;
  }

  function updateArchive(selection, pastEvents) {
    const { year, month } = selection;
    const archiveOnly = period.parentElement === archive;
    const availableEvents = (archiveOnly ? pastEvents : events).filter(event => matchesGroup(event, selection));
    const years = new Set(year ? [year] : []);
    for (const event of availableEvents) {
      const last = Number(event.dataset.end.slice(0, 4));
      for (let value = Number(event.dataset.start.slice(0, 4)); value <= last; value++) years.add(String(value));
    }
    setOptions(yearSelect, [...years].sort().reverse(), year);
    const months = [];
    if (year) {
      for (let value = 12; value >= 1; value--) {
        const key = year + '-' + String(value).padStart(2, '0');
        if (key === month || availableEvents.some(event => inPeriod(event, key))) months.push(key);
      }
    }
    setOptions(monthSelect, months, month, monthName);
    monthField.hidden = !months.length;
    period.hidden = archiveOnly && !availableEvents.length && !year;
    const hasResults = Boolean(past.querySelector(':scope > :not([hidden])'));
    const hasPeriodPicker = archiveOnly && !period.hidden;
    archive.hidden = !hasResults && !hasPeriodPicker && (location.hash !== '#past' || !empty.hidden);
    archiveEmpty.hidden = hasResults || !empty.hidden;
  }

  function placePeriodPicker() {
    // Use the layout's container query to keep the visual and keyboard order in sync.
    const sidebar = getComputedStyle(filters).display === 'grid';
    const parent = sidebar ? filters : archive;
    if (period.parentElement === parent) return;
    const active = period.contains(document.activeElement) ? document.activeElement : null;
    const keyboardFocus = active?.matches(':focus-visible');
    parent.insertBefore(period, sidebar ? filters.querySelector('[data-calendar-count]') : archiveEmpty);
    showSelection();
    if (!active) return;
    const selectedVenue = venueLinks.find(link => link.hasAttribute('aria-current'));
    const next = [active, yearSelect, selectedVenue].find(control => control?.getClientRects().length);
    next?.focus({ preventScroll: true });
    if (keyboardFocus) next?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  function showSelection() {
    const url = new URL(location.href);
    const selection = readSelection(url);

    // A shared event remains reachable even with an older, conflicting set of filters.
    const target = events.find(event => '#' + event.id === url.hash);
    if (target && (!inPeriod(target, selection.month || selection.year) || !matchesGroup(target, selection))) {
      if (!inPeriod(target, selection.month || selection.year)) {
        selection.month = '';
        selection.year = '';
      }
      if (target.dataset.audience !== 'kids') selection.kids = false;
      if (target.dataset.venue !== selection.venue) selection.venue = '';
      if (target.dataset.format !== selection.format) selection.format = '';
      if (!target.dataset.topics.split(' ').includes(selection.topic)) selection.topic = '';
      const destination = filterURL(selection);
      destination.hash = target.id;
      history.replaceState(history.state, '', destination);
    }

    const { year, month, kids, venue, format, topic } = selection;
    formatSelect.value = format;
    topicSelect.value = topic;
    const today = moscowDay();
    const currentEvents = [];
    const pastEvents = [];
    let visibleCurrent = 0;
    let visiblePast = 0;
    for (const event of events) {
      const expired = event.dataset.end < today;
      const matches = inPeriod(event, month || year) && matchesGroup(event, selection);
      event.hidden = !matches;
      if (today !== lastDate) updateScheduleDate(event, today);
      for (const item of event.querySelectorAll('[data-calendar-booking], [data-calendar-admission]')) item.hidden = expired;
      for (const item of event.querySelectorAll('[data-booking-source]')) item.hidden = !expired;
      if (expired) {
        pastEvents.push(event);
        if (matches) visiblePast++;
      } else {
        currentEvents.push(event);
        if (matches) visibleCurrent++;
      }
    }
    lastDate = today;
    order(upcoming, currentEvents.sort((a, b) => compareUpcomingEvents(a.dataset, b.dataset, today)));
    order(past, pastEvents.sort((a, b) => b.dataset.end.localeCompare(a.dataset.end) || compareEventStarts(b.dataset, a.dataset)));
    for (const link of audienceLinks) {
      const selectedKids = Boolean(link.dataset.calendarAudience);
      syncLink(link, filterURL({ ...selection, kids: selectedKids }), kids === selectedKids);
    }
    for (const link of venueLinks) {
      const selectedVenue = link.dataset.calendarVenue;
      syncLink(link, filterURL({ ...selection, venue: selectedVenue }), venue === selectedVenue);
    }
    const total = visiblePast + visibleCurrent;
    const filtered = Boolean(year || kids || venue || format || topic);
    calendar.querySelector('[data-no-upcoming]').hidden = visibleCurrent > 0;
    upcomingSection.hidden = filtered && !visibleCurrent;
    document.querySelector('[data-jump-past]').hidden = !pastEvents.length;
    calendar.querySelector('[data-family-source]').hidden = !kids;
    const familyShortcut = calendar.querySelector('[data-family-shortcut]');
    familyShortcut.href = filterURL({ ...selection, kids: true }).href;
    familyShortcut.hidden = kids;
    filters.querySelector('[data-calendar-count]').textContent = 'Количество событий — ' + total + '.';
    empty.hidden = !filtered || total > 0;
    if (!empty.hidden) {
      const when = month ? 'В выбранном месяце' : year ? 'В выбранном году' : 'В календаре пока';
      const scope = (kids ? ' для детей' : '') + (venue ? ' на этой площадке' : '');
      empty.querySelector('[data-empty-message]').textContent = format || topic
        ? 'По выбранным фильтрам событий нет.'
        : when + ' нет событий' + scope + '.';
    }
    updateArchive(selection, pastEvents);
    periodSelection.hidden = !year || !visibleCurrent || period.parentElement !== archive;
    periodLabel.textContent = month ? monthName(month) + ' ' + year : year;
    clearPeriod.href = filterURL({ ...selection, year: '', month: '' }).href;
  }

  function applyFilter(href) {
    if (href !== location.href) history.pushState(null, '', href);
    showSelection();
    const results = calendar.querySelector('.calendar-stream');
    if (getComputedStyle(filters).position === 'sticky' && results.getBoundingClientRect().top < 0) {
      results.scrollIntoView({ block: 'start' });
    }
  }

  taxonomy.addEventListener('change', () => {
    const selection = readSelection(new URL(location.href));
    selection.format = formatSelect.value;
    selection.topic = topicSelect.value;
    applyFilter(filterURL(selection).href);
  });

  period.addEventListener('change', event => {
    const selection = readSelection(new URL(location.href));
    selection.year = yearSelect.value;
    selection.month = event.target === monthSelect ? monthSelect.value : '';
    const destination = filterURL(selection);
    if (period.parentElement === archive || location.hash === '#past') destination.hash = 'past';
    applyFilter(destination.href);
  });

  calendar.addEventListener('click', event => {
    const link = event.target.closest('[data-calendar-audience], [data-calendar-venue], [data-calendar-reset], [data-calendar-clear-period]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    applyFilter(link.href);
    if (link === clearPeriod) {
      upcomingSection.focus({ preventScroll: true });
      upcomingSection.scrollIntoView({ block: 'start' });
    }
    if (link.hasAttribute('data-calendar-reset')) audienceLinks[0].focus();
  });

  filters.hidden = false;
  placePeriodPicker();
  new ResizeObserver(placePeriodPicker).observe(calendar);
  calendar.querySelector('[data-archive-tools]').hidden = false;
  calendar.querySelector('[data-jump-filters]').addEventListener('click', event => {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (location.hash !== '#calendar-filters') history.pushState(null, '', '#calendar-filters');
    venueLinks.find(link => link.hasAttribute('aria-current')).focus({ preventScroll: true });
    filters.scrollIntoView({ block: 'start' });
  });
  showSelection();
  window.addEventListener('popstate', showSelection);
  window.addEventListener('hashchange', showSelection);
  window.addEventListener('pageshow', showSelection);
  function refreshDay() {
    if (!document.hidden && moscowDay() !== lastDate) showSelection();
  }
  document.addEventListener('visibilitychange', refreshDay);
  window.setInterval(refreshDay, 60000);
})();
