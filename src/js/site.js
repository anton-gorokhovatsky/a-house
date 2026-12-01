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
  const largeType = parseFloat(getComputedStyle(document.documentElement).fontSize) > 20;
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
  const closeMenuLabel = toggle.dataset.closeLabel || 'Закрыть меню';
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
  const categories = siteMap?.querySelector('.site-index-navigation');
  const participation = house?.querySelector('.site-menu-participation');
  const sections = house?.querySelector('.menu-sections');
  const projects = sections?.querySelector('.site-menu-projects');
  const utilities = siteMap?.querySelector('.site-menu-utilities');
  const directions = utilities?.querySelector('.menu-visit');
  const mapDisclosures = siteMap?.querySelectorAll('.site-menu-disclosure');

  function arrangeSiteMap() {
    if (!siteMap) return;
    // Keep reading and keyboard order aligned with the visible groups at either width.
    if (compact.matches) {
      siteMap.prepend(house, directory, participation);
      directory.append(categories);
      siteMap.insertBefore(directions, utilities);
      utilities.querySelector('.home-menu-about').prepend(projects);
    } else {
      house.querySelector('.site-menu-columns').append(participation);
      sections.append(projects);
      utilities.append(directions);
      siteMap.append(...wideMapOrder);
    }
    for (const disclosure of mapDisclosures) disclosure.open = !compact.matches;
  }

  const guideList = menu.querySelector('[data-guide-events]');
  const guideEvents = guideList ? [...guideList.children] : [];
  let refreshGuideEvents;
  if (guideEvents.length) {
    const guideDates = guideEvents.map(item => item.dataset);
    const guideFallback = menu.querySelector('[data-guide-fallback]');
    import('./schedule-dates.js').then(({ moscowDay, selectGuideEvents, updateScheduleDate }) => {
      refreshGuideEvents = () => {
        const now = new Date();
        const today = moscowDay(now);
        const selected = new Set(selectGuideEvents(guideDates, now));
        for (const item of guideEvents) {
          item.hidden = !selected.has(item.dataset);
          if (!item.hidden) updateScheduleDate(item, today);
        }
        guideList.hidden = selected.size === 0;
        guideFallback.hidden = !guideList.hidden;
      };
      refreshGuideEvents();
    }, () => { /* Keep the visit information if the schedule script is unavailable. */ });
  }

  function openSubmenu(open) {
    if (!submenu || !trigger) return;
    trigger.setAttribute('aria-expanded', String(open));
    submenu.hidden = !open;
  }
  function openMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? closeMenuLabel : menuLabel);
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
    if (opening) refreshGuideEvents?.();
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

const journalContinuation = document.querySelector('.journal-continuation');
const journalNextLink = document.querySelector('.journal-next h2 > a');
if (journalContinuation) {
  journalContinuation.open = history.state?.journalContinuationOpen === true;
  journalContinuation.addEventListener('toggle', () => {
    history.replaceState({ ...history.state, journalContinuationOpen: journalContinuation.open }, '');
  });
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
  // A link in the pinned menu stays at the same screen position as the page scrolls.
  if (fromPinnedHeader) visitorReturn.scrollY = scrollY;
  // WebKit can overwrite the position of a fragment or a link after a long article.
  const restoreScroll = !samePage && (fromPinnedHeader || (location.hash && !inHeader) || link.closest('.journal-related')) &&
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
    let target = link;
    if (link.closest('.site-navigation[hidden]')) {
      target = header?.querySelector('.site-menu-toggle');
    } else if (link.closest('.site-submenu[hidden]')) {
      target = header?.querySelector('.site-presence-toggle');
    }
    if (!target?.getClientRects().length) return;
    target.focus({ preventScroll: true });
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

for (const gallery of document.querySelectorAll('.archive-gallery')) {
  const track = gallery.querySelector('.archive-gallery-track');
  if (!track) continue;
  const slides = [...track.querySelectorAll('img')];
  if (slides.length < 2) {
    track.removeAttribute('tabindex');
    continue;
  }
  track.setAttribute('role', 'group');
  track.setAttribute('aria-label', 'Просмотр изображений');
  const controls = document.createElement('div');
  controls.className = 'archive-gallery-controls';
  const strip = document.createElement('div');
  strip.className = 'archive-gallery-thumbs';
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Выбрать изображение');
  const status = document.createElement('span');
  status.dataset.galleryStatus = '';
  status.setAttribute('role', 'status');
  const buttons = slides.map((slide, index) => {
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
  controls.append(strip, status);
  gallery.append(controls);
  let current = -1;
  function show(index) {
    track.scrollTo({ left: index * track.clientWidth, behavior: 'instant' });
    update();
  }
  const update = () => {
    const position = Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / (track.clientWidth || 1))));
    if (position === current) return;
    if (current >= 0) {
      buttons[current].removeAttribute('aria-current');
      buttons[current].tabIndex = -1;
    }
    current = position;
    const selected = buttons[current];
    selected.setAttribute('aria-current', 'true');
    selected.tabIndex = 0;
    status.textContent = (current + 1) + ' из ' + slides.length;
    const item = selected.getBoundingClientRect();
    const rail = strip.getBoundingClientRect();
    if (item.left < rail.left + 4) strip.scrollLeft += item.left - rail.left - 4;
    if (item.right > rail.right - 4) strip.scrollLeft += item.right - rail.right + 4;
  };
  gallery.addEventListener('keydown', event => {
    const origin = buttons.indexOf(event.target);
    if (event.target !== track && origin < 0) return;
    const start = origin < 0 ? current : origin;
    const next = { ArrowLeft: start - 1, ArrowRight: start + 1, Home: 0, End: slides.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const index = Math.max(0, Math.min(slides.length - 1, next));
    show(index);
    if (origin >= 0) buttons[index].focus({ preventScroll: true });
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
