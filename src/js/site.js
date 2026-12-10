const movedPage = document.querySelector('a[data-moved-page]');
if (movedPage) {
  const destination = new URL(movedPage.href);
  destination.search = location.search;
  destination.hash = location.hash || destination.hash;
  location.replace(destination.href);
}

function followMovedSection() {
  const link = document.getElementById(location.hash.slice(1));
  if (!link?.matches('a[data-section-bookmark]')) return;
  const destination = new URL(link.href);
  if (destination.origin === location.origin) destination.search = location.search;
  location.replace(destination.href);
}
if (document.querySelector('[data-section-bookmark]')) {
  followMovedSection();
  window.addEventListener('hashchange', followMovedSection);
}

// Original compositions use a different drawing width at each breakpoint.
// Scale the composition as a whole so photographs and their captions stay together.
const boards = Array.from(document.querySelectorAll('.t396__artboard[data-artboard-screens]'));
const venuePrograms = document.querySelectorAll('[data-venue-program]');
if (venuePrograms.length) {
  const dateInMoscow = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' });
  function refreshVenuePrograms() {
    const today = dateInMoscow.format(new Date());
    for (const program of venuePrograms) {
      for (const item of program.querySelectorAll('[data-venue-end]')) item.hidden = item.dataset.venueEnd < today;
      program.querySelector('[data-venue-empty]').hidden = !!program.querySelector('li:not([hidden])');
    }
  }
  refreshVenuePrograms();
  window.addEventListener('pageshow', refreshVenuePrograms);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshVenuePrograms(); });
  window.setInterval(refreshVenuePrograms, 60000);
}
function fitCompositions() {
  const width = document.documentElement.clientWidth;
  for (const board of boards) {
    const sizes = board.dataset.artboardScreens.split(',').map(Number).sort((a, b) => a - b);
    const design = sizes.filter(size => size <= width).pop() || sizes[0];
    let mode = board.dataset.artboardUpscale;
    for (const size of [...sizes].reverse()) {
      if (size >= design) mode = board.getAttribute('data-artboard-upscale-res-' + size) || mode;
    }
    const scale = mode === 'window' ? width / design : 1;
    board.style.zoom = String(scale);
    board.style.setProperty('--artboard-scale', String(scale));
    board.style.width = mode === 'window' ? design + 'px' : '';
    // Coordinates can inherit from a larger breakpoint. The last coordinate
    // stays valid; the centre of that larger drawing does not.
    const activeSizes=[...sizes].reverse().filter(size=>size>=design);
    for (const node of board.children) {
      const prefix=node.hasAttribute('data-group-id')?'group':node.hasAttribute('data-elem-id')?'field':null;
      if (!prefix) continue;
      const field=name=>{
        let value=node.getAttribute('data-'+prefix+'-'+name+'-value');
        for(const size of activeSizes) value=node.getAttribute('data-'+prefix+'-'+name+'-res-'+size+'-value')??value;
        return value;
      };
      const left=field('left');
      if (left===null || (field('container')||'grid')!=='grid' || (field('axisx')||'left')!=='left' || field('leftunits')!=='px') continue;
      if (Number.isFinite(Number(left))) node.style.left='calc(50% - '+design/2+'px + '+Number(left)+'px)';
    }
    board.classList.add('t396__artboard_rendered');
  }
}
fitCompositions();
let pendingFrame = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(pendingFrame);
  pendingFrame = requestAnimationFrame(fitCompositions);
});

// The text and photographs share an artboard on the original spreads.
const readingBoards = [...document.querySelectorAll('[data-reading-scene]')];
for (const board of readingBoards) {
  board.style.setProperty('--reading-rows', String(board.querySelectorAll('[data-type-role]').length));
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
// Opt in only for the link the visitor just activated. Direct entry, focus,
// browser history and a visitor's own scrolling keep their native behaviour.
let followingAnchor = false;
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (reduced.matches || !link?.hash || link.origin !== location.origin || link.pathname !== location.pathname ||
      link.search !== location.search || link.matches('.skip-content, .calendar-results-shortcut') ||
      event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || link.hasAttribute('download') ||
      (link.target && link.target !== '_self')) return;
  followingAnchor = true;
  document.documentElement.setAttribute('data-anchor-scroll', '');
  requestAnimationFrame(() => document.documentElement.removeAttribute('data-anchor-scroll'));
}, true);
function interruptAnchorScroll() {
  if (!followingAnchor) return;
  followingAnchor = false;
  window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
}
window.addEventListener('wheel', interruptAnchorScroll, { passive: true });
window.addEventListener('pointerdown', interruptAnchorScroll, { passive: true });
window.addEventListener('keydown', event => {
  if (['Tab', ' ', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown'].includes(event.key)) interruptAnchorScroll();
});
document.addEventListener('scrollend', () => { followingAnchor = false; });
window.addEventListener('pagehide', () => { followingAnchor = false; });
function fitReadingText() {
  const root = document.documentElement;
  const largeType = parseFloat(getComputedStyle(root).fontSize) > 20;
  root.toggleAttribute('data-large-reading-text', largeType);
  for (const board of readingBoards) {
    board.classList.toggle('reading-flow', largeType || (reduced.matches && board.hasAttribute('data-cycling-copy')));
  }
}
fitReadingText();
reduced.addEventListener('change', fitReadingText);

// Automatic positioning yields as soon as the reader takes control.
function cancelPositioningOnInput() {
  const input = new AbortController();
  for (const type of ['keydown', 'pointerdown', 'touchstart', 'wheel', 'hashchange', 'pagehide']) {
    window.addEventListener(type, () => input.abort(), { capture: true, passive: true, signal: input.signal });
  }
  return input;
}

const header = document.querySelector('.site-header');
if (header) {
  const toggle = header.querySelector('.site-menu-toggle');
  const menu = document.getElementById(toggle.getAttribute('aria-controls'));
  const editorial = header.classList.contains('home-masthead');
  const menuLabel = toggle.getAttribute('aria-label');
  const headerLinks = [...header.querySelectorAll('a[href]')];
  const presence = header.querySelector('.site-nav-presence');
  const trigger = presence?.querySelector('button');
  const submenu = presence?.querySelector('.site-submenu');
  const compact = matchMedia('(max-width: 61.25em)');
  const coveredRegions = [document.getElementById('site-content'), document.getElementById('t-footer')];
  const regionsToRestore = new Set();
  const siteMap = menu.querySelector('.site-menu-grid');
  const wideMapOrder = [...(siteMap?.children ?? [])];
  const house = siteMap?.querySelector('.site-menu-details');
  const directory = siteMap?.querySelector('.site-directory-guide');
  const participation = house?.querySelector('.site-menu-participation');
  const sections = house?.querySelector('.menu-sections');
  const projects = sections?.querySelector('.site-menu-projects');
  const utilities = siteMap?.querySelector('.site-menu-utilities');

  function arrangeSiteMap() {
    if (!siteMap) return;
    // Keep reading and keyboard order aligned with the visible groups at either width.
    if (compact.matches) {
      siteMap.prepend(house, participation, directory);
      utilities.querySelector('.home-menu-about').prepend(projects);
    } else {
      house.querySelector('.site-menu-columns').append(participation);
      sections.append(projects);
      siteMap.append(...wideMapOrder);
    }
  }

  function openSubmenu(open) {
    if (!submenu || !trigger) return;
    trigger.setAttribute('aria-expanded', String(open));
    submenu.hidden = !open;
  }
  function openMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    if (menuLabel) toggle.setAttribute('aria-label', open ? 'Закрыть меню' : menuLabel);
    menu.hidden = (editorial || compact.matches) && !open;
    if (open && compact.matches) {
      for (const region of coveredRegions) {
        if (!region || region.inert) continue;
        region.inert = true;
        regionsToRestore.add(region);
      }
    } else {
      for (const region of regionsToRestore) region.inert = false;
      regionsToRestore.clear();
      openSubmenu(false);
    }
  }
  let entryBookmark = null;
  function measureHeader() {
    fitReadingText();
    document.documentElement.style.setProperty('--site-header-height', header.getBoundingClientRect().height + 'px');
    // Mobile text sizing can finish after fonts.ready, changing the sticky header again.
    if (entryBookmark?.getClientRects().length) entryBookmark.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  if (compact.matches) arrangeSiteMap();
  header.dataset.navReady = '';
  openMenu(false);
  measureHeader();
  new ResizeObserver(measureHeader).observe(header);
  // The home page handles its own routes. Other pages use native fragment links.
  if (location.hash && !document.getElementById('overview') && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
    const input = cancelPositioningOnInput();
    input.signal.addEventListener('abort', () => { entryBookmark = null; }, { once: true });
    window.addEventListener('pageshow', () => requestAnimationFrame(async () => {
      const bookmark = document.querySelector('main :is(section, article, h1, h2, h3, h4, dt, a[href]):target');
      if (!bookmark) {
        input.abort();
        return;
      }
      // Late type metrics can move a fragment target by several screens.
      bookmark.getBoundingClientRect();
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (input.signal.aborted || !bookmark.matches(':target')) return;
      entryBookmark = bookmark;
      measureHeader();
    }), { once: true, signal: input.signal });
  }
  compact.addEventListener('change', () => {
    if (editorial) {
      const focused = document.activeElement;
      const returnFocus = menu.contains(focused) ||
        (header.contains(focused) && !focused.getClientRects().length);
      openMenu(false);
      arrangeSiteMap();
      if (returnFocus) toggle.focus({ preventScroll: true });
      return;
    }
    if (compact.matches && menu.contains(document.activeElement)) toggle.focus({preventScroll: true});
    const focused = document.activeElement;
    const restoreFocus = !compact.matches && (focused === toggle || (header.contains(focused) && !focused.getClientRects().length));
    openMenu(false);
    if (restoreFocus) {
      const destination = header.querySelector('.site-header-brand[href]') || menu.querySelector('a[href]');
      destination?.focus({preventScroll: true});
    }
  });
  window.addEventListener('pageshow', event => { if (event.persisted) openMenu(false); });
  toggle.addEventListener('click', event => {
    const opening = menu.hidden;
    openMenu(opening);
    if (opening && editorial) {
      menu.scrollTop = 0;
      const field = menu.querySelector('input[type="search"]');
      const destination = !compact.matches && event.detail === 0 && field?.getClientRects().length ? field : menu;
      destination.focus({ preventScroll: true });
    } else if (!opening) toggle.focus({ preventScroll: true });
  });
  trigger?.addEventListener('click', () => openSubmenu(submenu.hidden));
  trigger?.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      openSubmenu(true);
      submenu.querySelector('a').focus();
    }
  });
  function dismissOutside(target) {
    if (!presence?.contains(target)) openSubmenu(false);
    if (!header.contains(target)) openMenu(false);
  }
  document.addEventListener('click', event => dismissOutside(event.target));
  document.addEventListener('focusin', event => dismissOutside(event.target));
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (submenu && !submenu.hidden) { openSubmenu(false); trigger.focus({ preventScroll: true }); }
    else if (toggle.getAttribute('aria-expanded') === 'true') {
      event.preventDefault();
      openMenu(false);
      toggle.focus({ preventScroll: true });
    }
  });
  // Continue into the page when the visitor tabs past the full-screen disclosure.
  menu.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.shiftKey || toggle.getAttribute('aria-expanded') !== 'true') return;
    const stops = [...menu.querySelectorAll('a[href], button:enabled, input:checked, details > summary')]
      .filter(item => item.getClientRects().length &&
        (item.matches('summary') || !item.closest('details:not([open])')));
    if (document.activeElement !== stops.at(-1)) return;
    openMenu(false);
    const precedingStops = [...header.querySelectorAll('a[href], button:enabled')].filter(item =>
      item.getClientRects().length && (item.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING));
    (precedingStops.at(-1) || toggle).focus({ preventScroll: true });
  });
  header.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || !link.hash || link.origin !== location.origin || link.pathname !== location.pathname ||
        link.search !== location.search || toggle.getAttribute('aria-expanded') !== 'true') return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    if (target.tabIndex < 0) target.tabIndex = -1;
    openMenu(false);
    const destination = link.href;
    // A selection may reveal its target as part of the fragment navigation.
    requestAnimationFrame(() => {
      if (location.href !== destination) return;
      if (document.activeElement === document.body || header.contains(document.activeElement)) {
        target.focus({ preventScroll: true });
      }
    });
  });
  for (const link of headerLinks) {
    if (link.origin === location.origin && link.pathname === location.pathname && !link.hash) link.setAttribute('aria-current', 'page');
  }
}

const journalNextLink = document.querySelector('.journal-next h2 > a');
if (journalNextLink) {
  let bookmarkTimer;
  window.addEventListener('scroll', () => {
    window.clearTimeout(bookmarkTimer);
    if (!history.state?.visitorReturn?.journalContinuation) return;
    // During Forward, WebKit can switch entries before pagehide.
    bookmarkTimer = window.setTimeout(() => {
      const state = history.state;
      const entry = state?.visitorReturn;
      if (!entry?.journalContinuation || entry.from !== location.href) return;
      const top = journalNextLink.getBoundingClientRect().top;
      if (Math.abs(top - entry.top) > 1) {
        history.replaceState({ ...state, visitorReturn: { ...entry, top } }, '');
      }
    }, 120);
  }, { passive: true });
}

const partnerProjects = document.querySelector('[data-page="special_projects"] main');

// Browsers restore the URL on Back. Restore the place to continue reading or tabbing as well.
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href]');
  if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self') || !/^https?:$/.test(link.protocol)) return;
  if (link.closest('.search-response')) return;
  const samePage = link.origin === location.origin && link.pathname === location.pathname && link.search === location.search;
  if (samePage && (!link.hash || link.hash === location.hash || !link.closest('[data-restore-fragment]'))) return;
  // Partner projects restore the corresponding visible occurrence of an article.
  if (partnerProjects?.contains(link) && link.origin === location.origin && /\/tpost\//.test(link.pathname)) {
    if (history.state?.visitorReturn) {
      const state = { ...history.state };
      delete state.visitorReturn;
      history.replaceState(state, '');
    }
    return;
  }
  const matches = [...document.links].filter(item => item.href === link.href);
  const visitorReturn = { from: location.href, href: link.href, occurrence: matches.indexOf(link), top: link.getBoundingClientRect().top };
  if (samePage) visitorReturn.fragment = true;
  if (link === journalNextLink) visitorReturn.journalContinuation = true;
  const inHeader = header?.contains(link);
  const fromPinnedHeader = inHeader && scrollY > 0 && getComputedStyle(header).position === 'sticky';
  const fromJournalControls = link.closest('.journal-options');
  // A link in a pinned control can have the same screen position at different places in the page.
  if (fromPinnedHeader || fromJournalControls) visitorReturn.scrollY = scrollY;
  if (fromJournalControls) visitorReturn.journalScrollTop = fromJournalControls.scrollTop;
  const fromJournalListing = link.origin === location.origin &&
    link.closest('.journal-page :is(.journal-lead, .journal-card, .journal-latest, .journal-chronology)');
  // WebKit can overwrite the position of a fragment or a link after a long article.
  const restoreScroll = !samePage && (fromPinnedHeader || fromJournalControls || (location.hash && !inHeader) || fromJournalListing || link.closest('.journal-related')) &&
    history.scrollRestoration === 'auto';
  if (restoreScroll) visitorReturn.restoreAutomaticScroll = true;
  history.replaceState({ ...history.state, visitorReturn }, '');
  if (restoreScroll) history.scrollRestoration = 'manual';
});

function restoreVisitor(returning) {
  const entry = history.state?.visitorReturn;
  if (!entry) return;
  if (!returning || !entry.journalContinuation) {
    const state = { ...history.state };
    delete state.visitorReturn;
    history.replaceState(state, '');
  }
  if (entry.from && entry.from !== location.href) return;
  if (!returning) {
    if (entry.restoreAutomaticScroll) history.scrollRestoration = 'auto';
    return;
  }
  const link = [...document.links].filter(item => item.href === entry.href)[entry.occurrence];
  const input = cancelPositioningOnInput();
  let ownsScroll = entry.restoreAutomaticScroll;
  function finishRestoring() {
    input.abort();
    if (ownsScroll && entry.from === location.href) history.scrollRestoration = 'auto';
    ownsScroll = false;
    window.removeEventListener('pagehide', finishRestoring);
  }
  window.addEventListener('pagehide', finishRestoring, { once: true });
  requestAnimationFrame(async () => {
    if (ownsScroll && link) {
      // On a recreated WebKit page, layout and the sticky header can still be using fallback fonts.
      link.getBoundingClientRect();
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
    const interrupted = input.signal.aborted;
    finishRestoring();
    if (!link || interrupted || (entry.from && entry.from !== location.href)) return;
    for (let details = link.closest('details'); details; details = details.parentElement.closest('details')) details.open = true;
    const journalOptions = link.closest('.journal-options');
    let target = link;
    if (link.closest('.site-navigation[hidden]')) {
      target = header?.querySelector('.site-menu-toggle');
    } else if (link.closest('.site-submenu[hidden]')) {
      target = header?.querySelector('.site-presence-toggle');
    } else if (journalOptions && !link.getClientRects().length) {
      link.closest('.journal-list-controls').querySelector('.journal-control-toggle').setAttribute('aria-expanded', 'true');
    }
    if (!target?.getClientRects().length) return;
    target.focus({ preventScroll: true });
    if (journalOptions && Number.isFinite(entry.journalScrollTop)) journalOptions.scrollTop = entry.journalScrollTop;
    if (Number.isFinite(entry.scrollY)) window.scrollTo({ top: entry.scrollY, behavior: 'instant' });
    else if (target === link) window.scrollBy({ top: link.getBoundingClientRect().top - entry.top, behavior: 'instant' });
  });
}

window.addEventListener('pageshow', event => {
  restoreVisitor(event.persisted || performance.getEntriesByType('navigation')[0]?.type === 'back_forward');
});
window.addEventListener('hashchange', event => {
  if (event.newURL === location.href && history.state?.visitorReturn?.fragment) restoreVisitor(true);
});

if (partnerProjects) {
  const articles = [...partnerProjects.querySelectorAll('a[href]')].filter(link =>
    link.origin === location.origin && /\/tpost\/[^/]+\/?$/.test(link.pathname));
  const matchingLinks = path => articles.filter(link => link.pathname === path);

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const state = { ...history.state };
    if (articles.includes(link)) {
      state.articleReturn = {
        path: link.pathname, occurrence: matchingLinks(link.pathname).indexOf(link), top: link.getBoundingClientRect().top
      };
    } else if (state.articleReturn) {
      delete state.articleReturn;
    } else return;
    history.replaceState(state, '');
  });

  window.addEventListener('pageshow', event => {
    const entry = history.state?.articleReturn;
    if (!entry) return;
    const returning = event.persisted || window.navigation?.activation?.navigationType === 'traverse' ||
      performance.getEntriesByType?.('navigation')?.[0]?.type === 'back_forward';
    if (!returning) return;
    const matches = matchingLinks(entry.path);
    const original = matches[entry.occurrence];
    const link = original?.getClientRects().length ? original : matches.find(item => item.getClientRects().length);
    if (!link) return;
    link.focus({ preventScroll: true });
    // WebKit can restore scroll before the responsive project layout has settled.
    requestAnimationFrame(() => {
      if (document.activeElement !== link) return;
      const shift = link.getBoundingClientRect().top - entry.top;
      if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: 'instant' });
    });
  });
}

function galleryPlayback(track, slides, status, show) {
  const count = slides.length;
  const picker = document.createElement('div');
  picker.className = 'archive-gallery-picker';
  picker.style.setProperty('--gallery-count', count);
  const viewport = document.createElement('div');
  viewport.className = 'archive-gallery-window';
  const markers = document.createElement('span');
  markers.className = 'archive-gallery-markers';
  markers.setAttribute('aria-hidden', 'true');
  for (let index = 0; index < count; index += 1) markers.append(document.createElement('span'));
  const progress = document.createElement('span');
  progress.className = 'archive-gallery-progress';
  progress.setAttribute('aria-hidden', 'true');
  const fill = document.createElement('span');
  progress.append(fill);

  const range = document.createElement('input');
  range.type = 'range';
  range.min = '1';
  range.max = String(count);
  range.value = '1';
  range.setAttribute('aria-label', 'Выбрать фото');
  range.setAttribute('aria-controls', track.id);
  viewport.append(markers, progress, range);
  picker.append(viewport);

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'archive-gallery-playback';
  toggle.setAttribute('aria-controls', track.id);
  status.classList.add('screen-reader-only');

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const menuToggle = document.querySelector('#t-header .site-menu-toggle');
  const menuIsOpen = () => menuToggle?.getAttribute('aria-expanded') === 'true';
  const timer = fill.animate(
    [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
    { duration: 6000, fill: 'both' }
  );
  let playing = !reduceMotion.matches;
  let visible = false;
  let frame = 0;
  let scrubPointer = null;
  const isRunning = () => playing && visible && !document.hidden && !menuIsOpen();

  function sync() {
    const running = isRunning();
    if (running) {
      slides[(frame + 1) % count].loading = 'eager';
      timer.play();
    } else timer.pause();
    status.setAttribute('aria-live', running ? 'off' : 'polite');
  }
  function setPlaying(value) {
    playing = value;
    toggle.dataset.playing = String(playing);
    toggle.setAttribute('aria-label', playing ? 'Пауза' : 'Запустить автоперелистывание');
    sync();
  }
  function update(position) {
    frame = position;
    picker.style.setProperty('--gallery-frame', frame);
    range.value = String(frame + 1);
    range.setAttribute('aria-valuetext', status.textContent);
    timer.currentTime = 0;
    sync();
  }
  function pause() {
    if (!playing) return;
    setPlaying(false);
    show(frame);
  }
  function finishScrubbing(event) {
    if (event.pointerId !== scrubPointer) return;
    scrubPointer = null;
    picker.style.removeProperty('--gallery-scrub-frame');
  }

  range.addEventListener('focus', pause);
  range.addEventListener('pointerdown', event => {
    pause();
    scrubPointer = event.pointerId;
    // Keep the native slider's coordinate system fixed until the pointer is released.
    picker.style.setProperty('--gallery-scrub-frame', frame);
  });
  window.addEventListener('pointerup', finishScrubbing);
  window.addEventListener('pointercancel', finishScrubbing);
  range.addEventListener('input', () => {
    pause();
    show(Number(range.value) - 1);
  });
  track.addEventListener('focus', pause);
  track.addEventListener('pointerdown', pause, { passive: true });
  track.addEventListener('wheel', event => {
    if (event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) pause();
  }, { passive: true });
  toggle.addEventListener('click', () => {
    if (playing) pause();
    else setPlaying(true);
  });
  reduceMotion.addEventListener('change', event => { if (event.matches) pause(); });
  document.addEventListener('visibilitychange', sync);
  if (menuToggle) {
    new MutationObserver(() => {
      sync();
      if (menuIsOpen()) show(frame);
    }).observe(menuToggle, { attributeFilter: ['aria-expanded'] });
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .5;
    sync();
  }, { threshold: .5 }).observe(track);
  timer.onfinish = () => {
    if (!isRunning()) return;
    const next = (frame + 1) % count;
    show(next, next !== 0 && !reduceMotion.matches ? 'smooth' : 'instant');
  };
  setPlaying(playing);
  return { picker, toggle, update, pause };
}

for (const gallery of document.querySelectorAll('.archive-gallery')) {
  const track = gallery.querySelector('.archive-gallery-track');
  if (!track) continue;
  const slides = [...track.querySelectorAll('img')];
  if (slides.length < 2) {
    track.removeAttribute('tabindex');
    continue;
  }
  track.setAttribute('role', 'group');
  if (!track.hasAttribute('aria-label')) track.setAttribute('aria-label', 'Просмотр изображений');
  const controls = document.createElement('div');
  controls.className = 'archive-gallery-controls';
  const strip = document.createElement('div');
  strip.className = 'archive-gallery-thumbs';
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Выбрать изображение');
  const status = document.createElement('span');
  status.dataset.galleryStatus = '';
  status.setAttribute('role', 'status');
  const playback = gallery.hasAttribute('data-gallery-playback')
    ? galleryPlayback(track, slides, status, show)
    : null;
  const thumbnails = playback ? [] : slides.map((slide, index) => {
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.tabIndex = -1;
    const number = 'Фото ' + (index + 1) + ' из ' + slides.length;
    pick.setAttribute('aria-label', slide.alt ? number + '. ' + slide.alt : number);
    const thumb = document.createElement('img');
    thumb.alt = '';
    thumb.loading = 'lazy';
    thumb.sizes = '60px';
    if (slide.srcset) thumb.srcset = slide.srcset;
    thumb.src = slide.src;
    pick.append(thumb);
    pick.addEventListener('click', () => show(index));
    strip.append(pick);
    return pick;
  });
  if (playback) controls.append(playback.picker, playback.toggle, status);
  else controls.append(strip, status);
  gallery.append(controls);
  let current = -1;
  function show(index, behavior = 'instant') {
    const position = Math.max(0, Math.min(slides.length - 1, index));
    track.scrollTo({ left: position * track.clientWidth, behavior });
    if (behavior === 'instant') update();
  }
  const update = () => {
    if (!track.clientWidth) return;
    const position = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / (track.clientWidth || 1))));
    if (position === current) return;
    status.textContent = (position + 1) + ' из ' + slides.length;
    if (playback) {
      current = position;
      playback.update(position);
      return;
    }
    if (current >= 0) {
      thumbnails[current].removeAttribute('aria-current');
      thumbnails[current].tabIndex = -1;
    }
    current = position;
    const selected = thumbnails[current];
    selected.setAttribute('aria-current', 'true');
    selected.tabIndex = 0;
    const item = selected.getBoundingClientRect();
    const rail = strip.getBoundingClientRect();
    if (item.left < rail.left + 4) strip.scrollLeft += item.left - rail.left - 4;
    if (item.right > rail.right - 4) strip.scrollLeft += item.right - rail.right + 4;
  };
  gallery.addEventListener('keydown', event => {
    const origin = thumbnails.indexOf(event.target);
    if (event.target !== track && origin < 0) return;
    const start = origin < 0 ? current : origin;
    const next = { ArrowLeft: start - 1, ArrowRight: start + 1, Home: 0, End: slides.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    playback?.pause();
    const index = Math.max(0, Math.min(slides.length - 1, next));
    show(index);
    if (origin >= 0) thumbnails[index].focus({ preventScroll: true });
  });
  track.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(track);
  update();
}
for (const video of document.querySelectorAll('[data-archive-video]')) {
  video.querySelector('button')?.addEventListener('click',event => {
    const player = document.createElement('iframe');
    player.src='https://www.youtube-nocookie.com/embed/'+video.dataset.archiveVideo;
    player.title='Видео публикации A–House';
    player.allowFullscreen=true;
    player.referrerPolicy='strict-origin-when-cross-origin';
    event.currentTarget.replaceWith(player);
  });
}
