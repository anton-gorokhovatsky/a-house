import { compareEventStarts, compareUpcomingEvents, moscowDay, updateScheduleDate } from './schedule-dates.js';

(() => {
  const calendar = document.querySelector('[data-calendar]');
  if (!calendar) return;
  const filters = document.getElementById('calendar-filters');
  const months = filters.querySelector('.calendar-months');
  const monthLinks = [...filters.querySelectorAll('[data-calendar-month]')];
  const monthYears = [...months.querySelectorAll('.calendar-filter-year')];
  const audienceLinks = [...filters.querySelectorAll('[data-calendar-audience]')];
  const venueLinks = [...filters.querySelectorAll('[data-calendar-venue]')];
  const events = [...calendar.querySelectorAll('[data-calendar-event]')];
  const upcomingSection = document.getElementById('upcoming');
  const upcoming = calendar.querySelector('[data-upcoming-list]');
  const past = calendar.querySelector('[data-past-list]');
  const archive = document.getElementById('past');
  const archiveEmpty = archive.querySelector('[data-archive-empty]');
  const empty = calendar.querySelector('[data-calendar-empty]');
  const monthSelection = calendar.querySelector('[data-month-selection]');
  const monthLabel = monthSelection.querySelector('[data-selected-month]');
  const clearMonth = monthSelection.querySelector('[data-calendar-clear-month]');
  let lastDate;

  function filterURL({ month, kids, venue }) {
    const url = new URL(location.pathname, location.origin);
    if (month) url.searchParams.set('month', month);
    if (kids) url.searchParams.set('audience', 'kids');
    if (venue) url.searchParams.set('venue', venue);
    return url;
  }

  function inMonth(event, month) {
    return !month || (event.dataset.start.slice(0, 7) <= month && month <= event.dataset.end.slice(0, 7));
  }

  function matchesGroup(event, { kids, venue }) {
    return (!kids || event.dataset.audience === 'kids') && (!venue || event.dataset.venue === venue);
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

  function updateArchive(selection) {
    const { month } = selection;
    const archiveOnly = months.parentElement === archive;
    const archiveEvents = [...past.children].filter(event => matchesGroup(event, selection));
    for (const link of monthLinks) {
      const key = link.dataset.calendarMonth;
      const available = !archiveOnly || !key || month === key || archiveEvents.some(event => inMonth(event, key));
      if (key) link.parentElement.hidden = !available;
      const destination = filterURL({ ...selection, month: key });
      if (archiveOnly) destination.hash = 'past';
      syncLink(link, destination, available && month === key);
    }
    for (const year of monthYears) year.hidden = !year.querySelector('li:not([hidden])');
    months.hidden = archiveOnly && !archiveEvents.length && !month;

    const hasResults = Boolean(past.querySelector(':scope > :not([hidden])'));
    const hasMonthPicker = archiveOnly && !months.hidden;
    archive.hidden = !hasResults && !hasMonthPicker && (location.hash !== '#past' || !empty.hidden);
    archiveEmpty.hidden = hasResults || !empty.hidden;
  }

  function placeMonthPicker() {
    // Use the layout's container query to keep the visual and keyboard order in sync.
    const sidebar = getComputedStyle(filters).display === 'grid';
    const parent = sidebar ? filters : archive;
    if (months.parentElement === parent) return;
    const active = months.contains(document.activeElement) ? document.activeElement : null;
    const keyboardFocus = active?.matches(':focus-visible');
    parent.insertBefore(months, sidebar ? filters.querySelector('[data-calendar-count]') : archiveEmpty);
    showSelection();
    if (!active) return;
    const selectedVenue = venueLinks.find(link => link.hasAttribute('aria-current'));
    const next = [active, monthLinks[0], selectedVenue].find(link => link?.getClientRects().length);
    next?.focus({ preventScroll: true });
    if (keyboardFocus) next?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  function showSelection() {
    const url = new URL(location.href);
    const requested = url.searchParams.get('month') || '';
    const requestedVenue = url.searchParams.get('venue');
    const selection = {
      month: /^\d{4}-(?:0[1-9]|1[0-2])$/.test(requested) ? requested : '',
      kids: url.searchParams.get('audience') === 'kids',
      venue: venueLinks.some(link => link.dataset.calendarVenue === requestedVenue) ? requestedVenue : ''
    };

    // A shared event remains reachable even with an older, conflicting set of filters.
    const target = events.find(event => '#' + event.id === url.hash);
    if (target && (!inMonth(target, selection.month) || !matchesGroup(target, selection))) {
      if (!inMonth(target, selection.month)) selection.month = '';
      if (target.dataset.audience !== 'kids') selection.kids = false;
      if (target.dataset.venue !== selection.venue) selection.venue = '';
      const destination = filterURL(selection);
      destination.hash = target.id;
      history.replaceState(history.state, '', destination);
    }

    const { month, kids, venue } = selection;
    const today = moscowDay();
    const currentEvents = [];
    const pastEvents = [];
    let visibleCurrent = 0;
    let visiblePast = 0;
    for (const event of events) {
      const expired = event.dataset.end < today;
      const matches = inMonth(event, month) && matchesGroup(event, selection);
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
    const filtered = Boolean(month || kids || venue);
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
      const period = month ? 'В выбранном месяце' : 'В календаре пока';
      const scope = (kids ? ' для детей' : '') + (venue ? ' на этой площадке' : '');
      empty.querySelector('[data-empty-message]').textContent = period + ' нет событий' + scope + '.';
    }
    updateArchive(selection);
    const selectedMonth = monthLinks.find(link => link.dataset.calendarMonth === month);
    monthSelection.hidden = !month || !visibleCurrent || months.parentElement !== archive;
    monthLabel.textContent = selectedMonth?.getAttribute('aria-label') || month;
    clearMonth.href = filterURL({ ...selection, month: '' }).href;
  }

  calendar.addEventListener('click', event => {
    const link = event.target.closest('[data-calendar-month], [data-calendar-audience], [data-calendar-venue], [data-calendar-reset], [data-calendar-clear-month]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (link.href !== location.href) history.pushState(null, '', link.href);
    showSelection();
    const results = calendar.querySelector('.calendar-stream');
    if (getComputedStyle(filters).position === 'sticky' && results.getBoundingClientRect().top < 0) {
      results.scrollIntoView({ block: 'start' });
    }
    if (months.parentElement === archive && months.contains(link)) link.scrollIntoView({ block: 'nearest' });
    if (link === clearMonth) {
      upcomingSection.focus({ preventScroll: true });
      upcomingSection.scrollIntoView({ block: 'start' });
    }
    if (link.hasAttribute('data-calendar-reset')) audienceLinks[0].focus();
  });

  filters.hidden = false;
  placeMonthPicker();
  new ResizeObserver(placeMonthPicker).observe(calendar);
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
