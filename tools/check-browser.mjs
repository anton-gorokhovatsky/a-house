import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { chromium, devices, webkit } from 'playwright-core';
import { journalStories } from '../src/data/journal.mjs';
import { membershipSettings, projectRoot, readEventCatalog, siteBase } from './build.mjs';
import { eventDestination } from './calendar.mjs';
import { pdfMetadata } from './archive.mjs';
import { previewServer } from './preview.mjs';
import { checkMembershipTransport } from './check-membership.mjs';
import { checkTheme } from './check-theme.mjs';
import { checkFeaturePages } from './check-feature-pages.mjs';
import { editorialText } from './typography.mjs';

const useWebKit = process.argv[2] === '--webkit';
const outputDirectory = process.argv[useWebKit ? 3 : 2];
const base = siteBase(process.env.SITE_BASE);
const server = previewServer(path.resolve(outputDirectory ?? path.join(projectRoot, 'dist')), base);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + base;
const jobCatalog = JSON.parse(await readFile(path.join(projectRoot, 'src/data/jobs.json'), 'utf8')).jobs;
const printCatalog = JSON.parse(await readFile(path.join(projectRoot, 'src/data/print-editions.json'), 'utf8'));
const bookCatalog = JSON.parse(await readFile(path.join(projectRoot, 'src/data/press-books.json'), 'utf8'));
const projectGroups = JSON.parse(await readFile(path.join(projectRoot, 'src/data/projects.json'), 'utf8'));

async function renderedWordGaps(locator) {
  return locator.evaluate(async element => {
    await document.fonts.ready;
    const nodes = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const gaps = [];
    let previous;
    let space = false;
    for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
      for (let index = 0; index < node.length; index++) {
        if (/\s/.test(node.data[index])) {
          space = true;
          continue;
        }
        range.setStart(node, index);
        range.setEnd(node, index + 1);
        const rect = range.getBoundingClientRect();
        if (space && previous) gaps.push(rect.top >= previous.bottom ? null : rect.left - previous.right);
        previous = rect;
        space = false;
      }
    }
    return gaps;
  });
}

async function checkHouseVisit(page) {
  const pageBody = page.getByRole('main');
  const photo = pageBody.locator('.institution-opening img');
  await photo.scrollIntoViewIfNeeded();
  await photo.evaluate(image => image.decode());
  assert.ok(await photo.isVisible());
  assert.match(await pageBody.innerText(), /Большой\s+Афанасьевский/);
  await pageBody.getByRole('link', {name: 'Резиденты Дома', exact: true}).click();
  const residents = pageBody.locator('#residents');
  await residents.getByRole('heading').waitFor();
  assert.ok(await residents.getByRole('link').count() >= 5, 'The House names its residents and links to them');
}

async function checkAboutFilm(page) {
  const film = page.locator('#film');
  const host = film.locator('.institution-video');
  const external = film.getByRole('link', { name: 'Смотреть фильм на YouTube' });
  const videoId = await host.getAttribute('data-content-video-url-youtube');
  assert.equal(new URL(await external.getAttribute('href')).searchParams.get('v'), videoId);
  const originalMotion = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await host.scrollIntoViewIfNeeded();
  assert.equal(await host.locator('iframe').count(), 0, 'Reduced motion waits for an explicit play request');
  const provider = 'https://www.youtube-nocookie.com/embed/';
  const pattern = provider + '**';
  // Exercise the site's response to an unavailable film independently of YouTube's network.
  await page.route(pattern, route => route.fulfill({ contentType: 'text/html', body:
    '<script>addEventListener("message", () => parent.postMessage(JSON.stringify({event:"onError",info:153}), "*"))</script>' }));
  try {
    const request = page.waitForRequest(req => req.url().startsWith(provider + videoId));
    await host.getByRole('button', {name: 'Смотреть фильм об A–House'}).press('Enter');
    const src = new URL((await request).url());
    assert.equal(src.searchParams.get('mute'), '1');
    assert.equal(src.searchParams.get('controls'), '1');
    await film.getByRole('status').filter({hasText: 'Не удалось загрузить фильм'}).waitFor();
    assert.equal(await host.locator('iframe').count(), 0);
    assert.ok(await host.getByRole('button', {name: 'Попробовать еще раз'}).isVisible());
    assert.ok(await external.isVisible());
  } finally {
    await page.unroute(pattern);
    await page.emulateMedia({ reducedMotion: originalMotion ? 'reduce' : 'no-preference' });
  }
}

async function checkHomeProgramFeature(page, mobile = true) {
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00+03:00'));
  await page.goto(url);
  const featured = page.locator('[data-home-now]');
  const today = featured.locator('#architectural-photography');
  assert.equal(await today.locator('[data-relative-date]').innerText(), 'Сегодня в\u00a018:00');
  const image = today.locator('img');
  const width = await image.evaluate(async element => {
    await element.decode();
    return element.getBoundingClientRect().width;
  });
  const section = await page.locator('.home-program-head').boundingBox();
  assert.ok(Math.abs(width - section.width) < 1, 'The lead photograph must span the entire programme');
  assert.equal(await page.locator('#architectural-photography').count(), 1);
  const moreEvents = page.locator('[data-home-events] > article:visible');
  const upcoming = await page.locator('[data-home-events] > article:not([hidden])').evaluateAll(cards => cards.map(card => card.id));
  assert.deepEqual(await moreEvents.evaluateAll(cards => cards.map(card => card.id)), upcoming.slice(0, 4),
    'The overview shows the four next events after the illustrated feature');

  await page.clock.setFixedTime(new Date('2026-12-01T12:00:00+03:00'));
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow')));
  const next = featured.locator('#construction-innovation-pilots');
  assert.equal(await next.locator('[data-relative-date]').innerText(), 'Сегодня в\u00a018:30');
  assert.equal(await next.locator('img').count(), 0, 'An event without its own image is featured as text');
  assert.equal(await today.count(), 0);
  assert.ok(!await page.locator('#architectural-photography').isVisible());
  assert.equal(await moreEvents.count(), 4);
  assert.equal(await moreEvents.last().getAttribute('id'), upcoming[4],
    'The following event fills the available place when the date rolls over');

  await page.clock.setFixedTime(new Date('2026-12-10T12:00:00+03:00'));
  await page.goto(url);
  const international = featured.locator('#international-talent-moscow');
  const composition = await international.locator('img').evaluate(async (img, mobile) => {
    await img.decode();
    const photo = img.getBoundingClientRect();
    const event = img.closest('article');
    const summary = event.querySelector('.home-event-info > p').getBoundingClientRect();
    const caption = event.querySelector('figcaption').getBoundingClientRect();
    const cards = [...event.closest('.home-program').querySelectorAll('.home-events > article')]
      .filter(card => card.getClientRects().length);
    const column = cards[mobile ? 0 : 1].getBoundingClientRect();
    const sourceWidth = Number(img.getAttribute('width'));
    const sourceRatio = sourceWidth / Number(img.getAttribute('height'));
    return {
      completeFrame: Math.abs(photo.width / photo.height - sourceRatio) < .02 && photo.width <= img.naturalWidth,
      aboveCopy: photo.bottom <= summary.top,
      besideCopy: photo.left >= summary.right && photo.top <= summary.top && photo.bottom >= summary.bottom,
      sameColumn: Math.abs(photo.left - column.left) < 1 && Math.abs(caption.left - column.left) < 1 &&
        Math.abs(photo.width - Math.min(column.width, Math.floor(sourceWidth / 2))) < 1,
    };
  }, mobile);
  assert.ok(composition.completeFrame, 'The official photograph of the announcement keeps its full frame within the source width');
  assert.ok(mobile ? composition.aboveCopy : composition.besideCopy, 'The compact photograph sits with its copy at each width');
  assert.ok(composition.sameColumn, 'The compact photograph and its caption align with the following event cards');
  assert.equal(await international.locator('[data-event-booking]').count(), 0, 'The source link belongs to the event page');
  const title = international.getByRole('link', { name: /Иностранные таланты в Москве/u });
  if (mobile) await title.tap();
  else await title.press('Enter');
  await page.waitForURL(url + 'calendar/international-talent-moscow/');
  const program = page.getByRole('main').getByRole('link', { name: /Программа «Бизнес Москвы»/u });
  assert.equal(await program.getAttribute('href'), 'https://ahouseproject.com/moscow_business#program');
  assert.equal(await page.getByRole('main').getByRole('link', { name: /Страница встречи на Timepad/u }).getAttribute('href'),
    'https://a-housefest.timepad.ru/event/4322469/');
}

async function checkMobileExhibition(page) {
  const events = await readEventCatalog();
  const feature = events.find(event => event.home === 'feature');
  if (!feature?.photos?.length || !feature.booking) return;
  const cover = feature.photos.find(photo => photo.mobileLead) || feature.photos[0];
  await page.clock.setFixedTime(new Date(feature.start + 'T12:00:00+03:00'));
  await page.goto(url);
  const poster = page.locator('[data-home-now]');
  if (feature.venueId) {
    const map = await poster.locator('.home-venue-link').getAttribute('href');
    assert.ok(map.startsWith('https://') && await page.locator('#visit .home-map-link').evaluateAll(
      (links, destination) => links.some(link => link.href === destination), map),
      'The exhibition address and the corresponding house must open the same map');
  }
  for (const [width, height] of [[320, 480], [320, 568], [375, 560], [390, 664], [390, 740], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => scrollTo({top:0, behavior:'instant'}));
    const picture = poster.locator('img:visible');
    const frame = await picture.evaluate(async element => {
      await document.fonts.ready;
      await element.decode();
      return element.getBoundingClientRect().toJSON();
    });
    assert.ok((await picture.getAttribute('src')).endsWith(cover.file));
    assert.ok(frame.top >= 0 && frame.height >= height / 4 && frame.bottom < height,
      'A visitor should immediately see a substantial exhibition photograph');
    const action = poster.getByRole('link', { name: feature.booking.label });
    assert.equal(await action.getAttribute('href'), feature.booking.url);
    const title = poster.getByRole('heading', { name: feature.title });
    const heading = await title.boundingBox();
    assert.ok(await title.evaluate(element =>
      parseFloat(getComputedStyle(element).fontSize) >
      parseFloat(getComputedStyle(document.querySelector('#home-program-heading')).fontSize)),
    'The overview label must stay subordinate to the featured exhibition title');
    const details = title.getByRole('link', { name: feature.title });
    assert.equal(await details.getAttribute('href'), eventDestination(feature, new URL('calendar/', url).pathname));
    assert.ok((await details.boundingBox()).height >= 44);
    const place = await poster.locator('.home-venue-link').boundingBox();
    const button = await action.boundingBox();
    const events = page.locator('.home-program-head');
    assert.match(await page.locator('#overview > .home-introduction:first-child').innerText(),
      /платформа по\sразвитию архитектуры, дизайна и\sсреды\./);
    assert.equal(await page.locator('#overview > .home-introduction + #program').count(), 1);
    assert.ok(frame.bottom <= heading.y &&
      heading.y + heading.height <= place.y &&
      place.y + place.height <= button.y && button.height >= 44,
      'The opening scene leads from the exhibition photograph to the title and booking');
    if (width >= 375) assert.ok(heading.y + heading.height <= height, 'The full title fits on typical phone screens');
    if (height >= 844) assert.ok(button.y + button.height <= height, 'Booking is visible on a tall phone');
    await events.evaluate(el => el.scrollIntoView({block:'start', behavior:'instant'}));
    const titleAtProgram = await title.boundingBox();
    const atProgram = await action.boundingBox();
    assert.ok(titleAtProgram.y >= 0 && atProgram.y + atProgram.height <= height,
      'Even on a short phone the exhibition title and booking fit after scrolling to the programme');
  }
  await poster.getByRole('link', { name: feature.title }).tap();
  await page.waitForURL(url + 'calendar/' + feature.id + '/');
  const report = feature.links?.find(link => link.role === 'report');
  if (report) assert.equal(await page.getByRole('link', {name:report.label, exact:true}).getAttribute('href'), report.url);
  await page.goBack();
  await page.waitForURL(url);
  assert.ok(await poster.getByRole('link', { name: feature.title }).isVisible());
}

async function checkHomeNavigation(page) {
  await page.goto(url + '#projects');
  await page.evaluate(() => document.fonts.ready);
  const link = page.locator('.home-project-navigation a[href="#a-presence"]');
  const destination = page.locator('#a-presence');
  const arrived = () => {
    const header = document.getElementById('t-header').getBoundingClientRect();
    const top = document.getElementById('a-presence').getBoundingClientRect().top;
    return header.top === 0 && top >= header.bottom - 1 && top < header.bottom + 60;
  };
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    const start = await destination.evaluate(el => el.getBoundingClientRect().top);
    await link.click();
    if (reducedMotion === 'no-preference') {
      await page.waitForFunction(y => {
        const top = document.getElementById('a-presence').getBoundingClientRect().top;
        return top < y - 5 && top > innerHeight;
      }, start);
    } else {
      assert.ok(await page.evaluate(arrived), 'Reduced motion must arrive immediately below the pinned menu');
    }
    await page.waitForFunction(arrived);
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'a-presence');
    await page.goBack();
    await page.waitForFunction(() => document.activeElement?.matches('.home-project-navigation a[href="#a-presence"]'));
  }
  await page.goto(url);
  const scroll = await page.evaluate(async () => {
    await document.fonts.ready;
    window.scrollTo(0, 1500);
    return scrollY;
  });
  assert.ok(scroll > 0);
  const publication = page.locator('.site-main-navigation').getByRole('link', {name: 'Издательство', exact: true});
  const headerBox = await page.locator('#t-header').boundingBox();
  const box = await publication.boundingBox();
  assert.ok(headerBox.y === 0 && box.y >= 0 && box.y + box.height <= headerBox.height);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForURL(url + 'press/');
  await page.goBack();
  await page.waitForFunction(y => Math.abs(scrollY - y) <= 2 &&
    document.activeElement?.matches('.site-main-navigation a[href$="/press/"]'), scroll);
}

async function checkExpiredProgram(page) {
  await page.goto(url);
  const endDates = await page.locator('#program [data-end]').evaluateAll(items => items.map(item => item.dataset.end));
  if (!endDates.length) return;
  const afterProgram = new Date(endDates.sort().at(-1) + 'T12:00:00+03:00');
  afterProgram.setUTCDate(afterProgram.getUTCDate() + 1);
  await page.clock.setFixedTime(afterProgram);
  await page.reload();
  assert.ok(await page.locator('[data-events-empty]').isVisible(), 'An ended program must point visitors to fresh announcements');
  assert.equal(await page.locator('[data-home-now]').isVisible(), false, 'An expired exhibition cannot be featured as current');
  const ids = await page.locator('#program [data-end]').evaluateAll(items => items.map(item => item.id));
  await page.locator('[data-past-calendar]').click();
  await page.waitForURL(url + 'calendar/#past');
  const past = page.locator('#past');
  for (const id of ids) assert.ok(await past.locator('[id="' + id + '"]').isVisible());
  assert.equal(await past.locator('[data-calendar-booking]:visible').count(), 0, 'Expired entries must withdraw booking links');
  await page.goto(url + '#light-of-time');
  await page.waitForURL(url + 'calendar/#light-of-time');
  assert.ok(await past.locator('#light-of-time').isVisible(), 'Earlier home links must reach the archived event');
}

async function checkMembershipLayout(page) {
  const layouts = [];
  for (const route of ['a-friend/', 'member/?offer=member']) {
    await page.goto(url + route);
    layouts.push(await page.locator('.membership-layout').evaluate(layout => {
      return ['.membership-intro', '.membership-request'].map(selector => {
        const { left, width } = layout.querySelector(selector).getBoundingClientRect();
        return [left, width];
      });
    }));
  }
  assert.deepEqual(layouts[0], layouts[1], 'A–Friend and the club application share the same column edges and widths');
}

async function checkSharedPageLayout(page) {
  const columns = async (route, selectors) => {
    await page.goto(url + route);
    return page.evaluate(async selectors => {
      await document.fonts.ready;
      return selectors.map(selector => {
        const { left, width } = document.querySelector(selector).getBoundingClientRect();
        return [left, width];
      });
    }, selectors);
  };
  const [[brand], [title], [form]] = await columns('a_pass/', [
    '.site-header-brand', '.project-opening h1', '.project-form-column'
  ]);
  assert.equal(title, brand, 'The A–Pass title starts at the common page edge');
  assert.equal(form, title, 'The A–Pass form starts below the title');

  assert.deepEqual(
    await columns('', ['.home-press-release h4', '.home-press-release video']),
    await columns('press/', ['.press-release h2', '.press-release video']),
    'The featured print release has matching heading and video columns'
  );

  const documentText = ['.document-inner h1', '.document-copy'];
  assert.deepEqual(await columns('agreement/', documentText), await columns('mts_docs/', documentText),
    'A wide legal table must keep the common document text column');

  const [[articleTitle], [cover]] = await columns('tpost/5ynda974b1-kino-o-dizaine/', [
    '.publication-heading', '.publication-cover'
  ]);
  assert.equal(cover, articleTitle, 'A narrow publication cover starts at the reading column edge');
}

async function checkSectionHeadingScroll(page, mobile) {
  await page.goto(url + 'about/#principles');
  const { entry, middle, end, endBottom, boundary, mastheadBottom } = await page.locator('#principles').evaluate(async section => {
    await document.fonts.ready;
    const heading = section.querySelector('h2');
    const pause = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    section.scrollIntoView({ block: 'start', behavior: 'instant' });
    await pause();
    const entry = heading.getBoundingClientRect().top;
    scrollBy({ top: 260, behavior: 'instant' });
    await pause();
    const middle = heading.getBoundingClientRect();
    const mastheadBottom = document.getElementById('t-header').getBoundingClientRect().bottom;
    const sectionBottom = section.getBoundingClientRect().bottom;
    scrollBy({ top: sectionBottom - middle.top - middle.height / 2, behavior: 'instant' });
    await pause();
    const end = heading.getBoundingClientRect();
    const boundary = section.getBoundingClientRect().bottom;
    return { entry, middle: middle.top, end: end.top, endBottom: end.bottom, boundary, mastheadBottom };
  });
  assert.ok(entry >= mastheadBottom - 1, 'The first house opens below the masthead');
  if (mobile) {
    assert.ok(middle < 0, 'A stacked heading scrolls with the copy');
  } else {
    assert.ok(middle >= mastheadBottom && Math.abs(entry - middle) <= 1, 'The side heading stays below the masthead');
    assert.ok(end < middle - 1 && endBottom <= boundary + 1, 'The heading leaves with the end of its section');
  }
}

async function checkReadingReturn(page, mobile) {
  const friendLabel = membershipSettings('friend') ? 'Оформить подписку A–Friend' : 'Условия подписки A–Friend';
  const form = page.locator('#friend-form');
  const origins = [
    ['', '.home-friend-promo'],
    ['press/#current-issues', '#current-issues'],
    ['press/#print-archive', '#print-archive']
  ];
  for (const [path, section] of origins) {
    const origin = url + path;
    await page.goto(origin);
    const subscription = page.locator(section + ' a[href$="/a-friend/"]');
    assert.equal((await subscription.innerText()).replace(/\s+/g, ' '), friendLabel);
    assert.equal(await subscription.evaluate(link => link.href), url + 'a-friend/');
    const activationMarker = 'Subscription link position ';
    await subscription.evaluate(async (link, marker) => {
      await document.fonts.ready;
      link.scrollIntoView({ block: 'center', behavior: 'instant' });
      link.addEventListener('click', () => console.debug(marker + link.getBoundingClientRect().top), { once: true });
    }, activationMarker);
    const [activation] = await Promise.all([
      page.waitForEvent('console', {predicate: message => message.text().startsWith(activationMarker)}),
      mobile ? subscription.tap() : subscription.press('Enter')
    ]);
    const top = Number(activation.text().slice(activationMarker.length));
    assert.ok(Number.isFinite(top));
    await page.waitForURL(url + 'a-friend/');
    await form.waitFor();
    assert.equal(await page.locator('dialog[open]').count(), 0);
    assert.equal(await form.locator('input[name="product"]').getAttribute('value'), 'A-Friend');
    assert.equal(await page.locator('main').getByRole('link', { name: /app store|ahouseproject\.com|демоверси/i }).count(), 0);
    await page.goBack();
    await page.waitForURL(origin);
    await page.waitForFunction(({link, top}) => link === document.activeElement &&
      Math.abs(link.getBoundingClientRect().top - top) < 4, { link: await subscription.elementHandle(), top });
  }
  await page.goForward();
  await page.waitForURL(url + 'a-friend/');
  await form.waitFor();
  for (const fragment of ['#friend', '#a-friend']) {
    await page.goto(url + fragment);
    await page.waitForURL(url + 'a-friend/');
    assert.ok(await form.isVisible(), 'The former subscription bookmark reaches the same terms and order');
  }
  await page.goto(url + '?bookmark=friend#services-checkout');
  await page.waitForURL(url + 'a-friend/?bookmark=friend');
  assert.ok(await form.isVisible(), 'Published checkout bookmarks open the subscription at its current address');
  assert.equal(await page.getByRole('heading', {level: 1, name: 'A–Friend'}).count(), 1);
  assert.equal(await page.locator('meta[property="og:title"]').getAttribute('content'), 'A–Friend — подписка A–House');

  const freshIssues = page.locator('main').getByRole('link', { name: 'Свежие выпуски', exact: true });
  if (mobile) await freshIssues.tap();
  else await freshIssues.press('Enter');
  await page.waitForURL(url + 'press/#current-issues');
  assert.ok(await page.locator('#current-issues-title').isVisible());
  await page.goBack();
  await page.waitForURL(url + 'a-friend/?bookmark=friend');
  assert.ok(await form.isVisible());
}

async function checkCalendar(page, mobile) {
  const activate = locator => mobile ? locator.tap() : locator.press('Enter');
  const all = page.locator('[data-calendar-audience=""]');
  const kids = page.locator('[data-calendar-audience="kids"]');
  const period = page.getByRole('group', { name: 'Период событий' });
  const yearSelect = period.getByRole('combobox', { name: 'Год' });
  const monthSelect = page.locator('[data-calendar-month]');
  const rows = page.locator('[data-calendar-event]:visible');
  const controlsAndResults = () => page.locator('.calendar-opening h1, [data-calendar-audience], #calendar-filters .calendar-period, .calendar-stream').evaluateAll(elements =>
    elements.map(element => {
      const { left, top } = element.getBoundingClientRect();
      return [left, top];
    })
  );
  await page.goto(url + '#program');
  await page.waitForURL(url + 'calendar/');
  assert.ok(await page.locator('#upcoming').isVisible() && await page.locator('#past').isVisible());
  await kids.waitFor();
  assert.equal(await period.evaluate(el => el.parentElement.id), mobile ? 'past' : 'calendar-filters');
  assert.equal(await yearSelect.inputValue(), '');
  assert.equal(await monthSelect.isVisible(), false);
  if (mobile) {
    const firstEvent = await rows.first().boundingBox();
    assert.ok(firstEvent.y < (await period.boundingBox()).y, 'Upcoming events precede the archive controls on a phone');
  }
  await page.evaluate(() => document.fonts.ready);
  const surfaces = await page.locator('[data-calendar-audience=""], [data-calendar-venue=""], [data-calendar-year], [data-calendar-format], [data-calendar-topic]').evaluateAll(controls => controls.map(control => {
    const surface = control.matches('select') ? control.parentElement : control;
    const style = getComputedStyle(surface, '::after');
    const box = surface.getBoundingClientRect();
    const target = control.getBoundingClientRect();
    return {
      height: Math.round(box.height - parseFloat(style.insetBlockStart) - parseFloat(style.insetBlockEnd)),
      fill: style.backgroundColor,
      radius: style.borderRadius,
      targetHeight: target.height,
      surfaceFitsTarget: Math.abs(box.width - target.width) < 1
    };
  }));
  assert.equal(surfaces.length, 5);
  const {height, fill, radius} = surfaces[0];
  assert.ok(height > 0 && height < 44);
  assert.ok(surfaces.every(item => item.height === height && item.fill === fill && item.radius === radius &&
    item.targetHeight >= 44 && item.surfaceFitsTarget),
    'Calendar filters share the visible surface and keep a 44px target');
  const shortcut = page.locator('.calendar-results-shortcut');
  await shortcut.focus();
  const shortcutBox = await shortcut.boundingBox();
  assert.ok(shortcutBox.height >= 44 && shortcutBox.y < (await period.boundingBox()).y,
    'Keyboard and touch visitors must be able to skip the period controls');
  await shortcut.press('Enter');
  await page.waitForFunction(() => document.activeElement.id === 'calendar-results');
  await page.goBack();
  assert.equal(await rows.first().getByRole('heading').getByRole('link').evaluate(link => {
    link.blur();
    return getComputedStyle(link).textDecorationLine;
  }), 'none', 'Editorial event titles read without a line at rest');
  const positions = await controlsAndResults();
  for (const choice of [kids, all, kids]) {
    await activate(choice);
    assert.deepEqual(await controlsAndResults(), positions, 'Changing the audience must keep the filters and results in place');
  }
  assert.equal(new URL(page.url()).searchParams.get('audience'), 'kids');
  assert.ok(await rows.count() >= 2);
  assert.deepEqual(await rows.evaluateAll(items => [...new Set(items.map(item => item.dataset.audience))]), ['kids']);
  await yearSelect.selectOption('2024');
  assert.equal(new URL(page.url()).searchParams.get('year'), '2024');
  const launch = page.locator('#a-kids-first-issue');
  await activate(launch.getByRole('heading').getByRole('link'));
  await page.waitForURL(url + 'calendar/a-kids-first-issue/');
  await activate(page.locator('[data-event-calendar]'));
  await page.waitForURL(url + 'calendar/?year=2024&audience=kids#a-kids-first-issue');
  assert.equal(await yearSelect.inputValue(), '2024');
  assert.ok(await monthSelect.isVisible());
  assert.equal(await monthSelect.inputValue(), '');
  await monthSelect.selectOption('2024-11');
  assert.ok(await launch.isVisible());
  assert.equal(await launch.locator('a[href="https://t.me/ahousekids/143"]').count(), 1);
  assert.match(await launch.innerText(), /2024/);
  await page.reload();
  assert.ok(await launch.isVisible());
  const filtered = page.url();
  await activate(launch.getByRole('heading').getByRole('link'));
  await page.waitForURL(url + 'calendar/a-kids-first-issue/');
  assert.ok(await page.locator('h1').isVisible());
  assert.ok(await page.getByRole('main').locator('a[href="https://t.me/ahousekids/143"]').isVisible());
  assert.equal(await page.locator('.event-admission:visible').count(), 0);
  await page.goBack();
  await page.waitForURL(filtered);
  assert.equal(await rows.count(), 1);
  assert.ok(await launch.isVisible());
  await page.goto(url + 'calendar/?month=2000-01&audience=kids');
  assert.equal(await rows.count(), 0);
  assert.ok(await page.locator('[data-calendar-empty]').isVisible());
  assert.equal(await yearSelect.inputValue(), '2000');
  assert.ok(await period.isVisible(), 'A visitor can change the period after an empty result');
  await activate(page.locator('[data-jump-past]'));
  await page.waitForURL(url + 'calendar/#past');
  assert.ok(await page.locator('#past [data-calendar-event]:visible').count() > 0);
  if (!mobile) {
    const header = await page.locator('#t-header').boundingBox();
    const filterBox = await page.locator('#calendar-filters').boundingBox();
    assert.ok(filterBox.y >= header.y + header.height, 'Calendar filters stay below the pinned menu');
  }
  await page.goBack();
  await page.locator('[data-calendar-empty]').waitFor();
  await activate(page.locator('[data-calendar-reset]'));
  assert.ok(await rows.count() > 2);
  await page.goBack();
  await page.locator('[data-calendar-empty]').waitFor();
  for (const month of ['2026-05', '2026-06']) {
    await page.goto(url + 'calendar/?month=' + month);
    const festival = page.locator('#a-fest-2026');
    assert.ok(await festival.isVisible());
    assert.equal(await festival.locator('h3 a').getAttribute('href'), base + 'calendar/a-fest-2026/');
  }
  for (const year of ['2024', '2026']) {
    await page.goto(url + 'calendar/a-fest-' + year + '/');
    const archive = page.locator('.event-reading a').first();
    assert.equal(await archive.getAttribute('href'), base + 'a-fest/' + year + '/');
    await activate(archive);
    await page.waitForURL(url + 'a-fest/' + year + '/');
    await page.goBack();
    await archive.waitFor();
  }
  await page.goto(url + 'calendar/');
  assert.equal(await page.locator('h3 a[href="https://dompred.ru/events/marketing-mastermind"]').count(), 1);
  const notice = page.locator('#moscow-food-trade');
  assert.equal(await notice.isVisible(), false);
  await page.goto(url + 'calendar/#moscow-food-trade');
  await activate(notice.getByRole('heading').getByRole('link'));
  assert.match(await page.locator('.event-date').innerText(), /^Дата\s+не\s+подтверждена$/u);
  assert.equal(await page.locator('[data-event-ended], [data-event-admission]').count(), 0);

  const calendar = url + 'calendar/';
  const venues = page.getByRole('navigation', { name: 'Площадка события' });
  const allVenues = venues.getByRole('link', { name: 'Все площадки' });
  const house = venues.getByRole('link', { name: 'Дом A–House' });
  await page.goto(calendar);
  assert.ok(await allVenues.isVisible() && await page.locator('#archaeology-of-the-future').isVisible(),
    'The complete programme includes venues outside both houses');
  await activate(house);
  await page.waitForURL(calendar + '?venue=house');
  assert.equal(await house.getAttribute('aria-current'), 'true');
  assert.deepEqual(await rows.evaluateAll(items => [...new Set(items.map(item => item.dataset.venue))]), ['house']);
  await activate(kids);
  const noMatches = calendar + '?audience=kids&venue=house';
  await page.waitForURL(noMatches);
  assert.equal(await rows.count(), 0);
  assert.match(await page.locator('[data-empty-message]').innerText(), /для\sдетей\sна\sэтой площадке/);
  await page.goBack();
  assert.ok(await rows.count() > 0);
  await page.goForward();
  await page.waitForURL(noMatches);
  assert.equal(await rows.count(), 0);
  await activate(allVenues);
  await page.waitForURL(calendar + '?audience=kids');
  assert.ok(await launch.isVisible(), 'Resetting the venue preserves the audience');

  const houseNovember = calendar + '?month=2026-11&venue=house';
  const houseEvent = page.locator('#longevity-starts-with-place');
  await page.goto(houseNovember);
  assert.equal(await house.getAttribute('aria-current'), 'true');
  assert.equal(await yearSelect.inputValue(), '2026');
  assert.equal(await monthSelect.inputValue(), '2026-11');
  await activate(houseEvent.getByRole('heading').getByRole('link'));
  await page.waitForURL(calendar + 'longevity-starts-with-place/');
  assert.equal(await page.locator('[data-event-calendar]').evaluate(link => link.href), houseNovember + '#longevity-starts-with-place');
  await page.goBack();
  await page.waitForURL(houseNovember);
  assert.ok(await houseEvent.isVisible());
  await page.goto(calendar + '?month=2026-11&venue=entrepreneur#longevity-starts-with-place');
  await page.waitForURL(calendar + '?month=2026-11#longevity-starts-with-place');
  assert.ok(await houseEvent.isVisible(), 'A conflicting venue must not hide a directly linked event');

  const format = page.getByRole('combobox', { name: 'Формат', exact: true });
  const topic = page.getByRole('combobox', { name: 'Тема', exact: true });
  await page.goto(houseNovember);
  await format.selectOption('talk');
  assert.ok(await page.locator('#becoming-a-habit').isVisible());
  await topic.selectOption('health');
  const healthTalks = houseNovember + '&format=talk&topic=health';
  await page.waitForURL(healthTalks);
  assert.ok(await houseEvent.isVisible());
  assert.equal(await page.locator('#becoming-a-habit').isVisible(), false);
  await activate(houseEvent.getByRole('heading').getByRole('link'));
  await page.waitForURL(calendar + 'longevity-starts-with-place/');
  await activate(page.locator('[data-event-calendar]'));
  await page.waitForURL(healthTalks + '#longevity-starts-with-place');
  assert.equal(await format.inputValue(), 'talk');
  assert.equal(await topic.inputValue(), 'health');
  assert.ok(await houseEvent.isVisible());
}

async function checkArchivePeriod(page) {
  const yearSelect = page.locator('#past [data-calendar-year]');
  const monthSelect = page.locator('#past [data-calendar-month]');
  const upcoming = page.locator('#upcoming [data-calendar-event]:visible');
  const archived = page.locator('#past [data-calendar-event]:visible');
  await page.clock.setFixedTime(new Date('2026-11-26T12:00:00+03:00'));
  await page.goto(url + 'calendar/#past');
  assert.equal(await monthSelect.isVisible(), false);
  await yearSelect.selectOption('2026');
  await page.waitForURL(url + 'calendar/?year=2026#past');
  assert.equal(await monthSelect.locator('option[value="2026-12"]').count(), 0, 'An upcoming-only month is absent from the mobile archive');
  assert.ok(await archived.count() > 0);
  assert.ok(await archived.evaluateAll(rows => rows.every(row =>
    row.dataset.start <= '2026-12-31' && row.dataset.end >= '2026-01-01'
  )), 'Choosing a year returns the whole year');
  assert.ok(await page.locator('#upcoming [data-start^="2026-12"]:visible').count() > 0,
    'Upcoming December events remain in the program');
  await monthSelect.selectOption('2026-11');
  await page.waitForURL(url + 'calendar/?month=2026-11#past');
  assert.ok(await archived.count() > 0);
  assert.ok(await archived.evaluateAll(rows => rows.every(row =>
    row.dataset.end >= '2026-11-01' && row.dataset.end < '2026-11-26'
  )));
  await page.goBack();
  await page.waitForURL(url + 'calendar/?year=2026#past');
  assert.equal(await yearSelect.inputValue(), '2026');
  assert.equal(await monthSelect.inputValue(), '');
  await page.goBack();
  await page.waitForURL(url + 'calendar/#past');
  assert.equal(await yearSelect.inputValue(), '');
  assert.equal(await monthSelect.isVisible(), false);

  await page.goto(url + 'calendar/?month=2026-12');
  await page.waitForURL(url + 'calendar/?month=2026-12');
  assert.ok(await upcoming.count() > 0, 'Existing upcoming month links still open the program');
  assert.equal(await archived.count(), 0);
  assert.equal(await page.locator('[data-selected-period]').innerText(), 'Декабрь 2026');
  await page.getByRole('link', {name: 'Сбросить период'}).tap();
  await page.waitForURL(url + 'calendar/');
  assert.ok(await page.locator('#upcoming [data-start^="2026-11"]:visible').count() > 0);
  assert.equal(await page.locator('[data-period-selection]').isVisible(), false);
  await page.goBack();
  await page.waitForURL(url + 'calendar/?month=2026-12');
  assert.ok(await page.locator('[data-period-selection]').isVisible());

  await page.clock.setFixedTime(new Date('2026-12-02T00:00:00+03:00'));
  await page.goto(url + 'calendar/#past');
  await yearSelect.selectOption('2026');
  await monthSelect.selectOption('2026-12');
  await page.waitForURL(url + 'calendar/?month=2026-12#past');
  assert.ok(await page.locator('#past [data-start="2026-12-01"]:visible').count() > 0);
  assert.ok(await upcoming.count() > 0);

  await page.goto(url + 'calendar/?venue=entrepreneur#past');
  await yearSelect.selectOption('2026');
  await monthSelect.selectOption('2026-11');
  await page.waitForURL(url + 'calendar/?month=2026-11&venue=entrepreneur#past');
  assert.ok(await page.locator('#past #a-forum-2026').isVisible());
  assert.deepEqual(await archived.evaluateAll(items => [...new Set(items.map(item => item.dataset.venue))]), ['entrepreneur']);
  await page.getByRole('link', { name: 'К фильтрам' }).tap();
  await page.waitForURL(url + 'calendar/?month=2026-11&venue=entrepreneur#calendar-filters');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.calendarVenue), 'entrepreneur');
}

async function checkVisitorLinks(page, mobile) {
  const activate = link => mobile ? link.tap() : link.press('Enter');
  await page.goto(url + '#industry');
  const jobs = page.locator('#jobs');
  const openings = jobs.locator('.home-job');
  const openingLinks = openings.locator('.home-job-apply');
  const addresses = await openingLinks.evaluateAll(links => links.map(link => link.href));
  const expected = jobCatalog.filter(job => job.status === 'open').map(job => job.url);
  assert.deepEqual(addresses.sort(), expected.sort(), 'The site must list every confirmed opening');
  assert.equal(new Set(addresses).size, addresses.length, 'Each role must open its own application');
  if (expected.length) {
    const summary = openings.first().locator('summary');
    if (!mobile) {
      await page.mouse.move(0, 0);
      const rest = await summary.evaluate(el => getComputedStyle(el).backgroundColor);
      await summary.hover({ position: { x: 10, y: 10 } });
      assert.notEqual(await summary.evaluate(el => getComputedStyle(el).backgroundColor), rest);
    }
    await activate(summary);
    assert.ok(await openingLinks.first().isVisible());
    await activate(summary);
    assert.ok(!await openingLinks.first().isVisible());
    await page.goto(url + '#' + await openings.first().getAttribute('id'));
    await openingLinks.first().waitFor();
  }
  const firstEarlier = jobCatalog.find(job => job.status === 'published');
  if (firstEarlier) {
    assert.equal(await jobs.locator('#job-' + firstEarlier.id).count(), 0);
    await page.goto(url + '#job-' + firstEarlier.id);
    await page.waitForURL(url + '#jobs');
    assert.ok(await jobs.getByRole('heading', { name: 'Работа в A–House' }).isVisible());
  }
  await page.goto(url);
  await activate(page.locator('.site-menu-toggle'));
  const about = page.locator('#site-navigation').getByRole('link', {name: 'Об A–House', exact: true});
  await activate(about);
  await page.waitForURL(url + 'about/');
  const destination = page.getByRole('main');
  assert.ok(await page.locator('.home-masthead').isVisible());
  assert.match(await destination.getByRole('heading', {level: 1}).innerText(), /A–House/);
  assert.match(await destination.innerText(), /Architectural Association/);
  assert.ok(await destination.locator('#principles a[href*="hf4zfkc051-otkritie-ahouse"]').isVisible());
  assert.equal(await destination.locator('#patrons img').count(), 22);
  await activate(destination.getByRole('navigation', {name: 'На этой странице'}).getByRole('link', {name: 'Вакансии', exact: true}));
  await page.waitForURL(url + 'about/#jobs');
  const aboutJobs = destination.locator('#jobs');
  const aboutApplications = aboutJobs.locator('.home-job-apply');
  assert.deepEqual((await aboutApplications.evaluateAll(links => links.map(link => link.href))).sort(), expected);
  if (expected.length) {
    await activate(aboutJobs.locator('.home-job summary').first());
    assert.ok(await aboutApplications.first().isVisible());
  }
  await page.goBack();
  await page.waitForURL(url + 'about/');
  if (mobile) await checkAboutFilm(page);
  await page.goBack();
  await page.waitForFunction(() => document.activeElement?.matches('.site-menu-toggle'));
  assert.equal(await page.locator('#publication-archive').count(), 0);
  assert.equal(await page.locator('#projects').isVisible(), false, 'The catalogue opens from navigation as its own view');
  const projects = projectGroups.flatMap(group => group.projects);
  const selected = ['news','directory'].map(key => projects.find(project => project.overview === key));
  const features = page.locator('.home-project-feature:visible');
  assert.deepEqual(await page.locator('#overview > [data-home-section]:visible').evaluateAll(items => items.map(item => item.id)),
    ['program', 'visit', 'gatherings']);
  assert.ok(await page.locator('#collection-community a[href$="/club/"]').isVisible());
  assert.equal(await page.locator('main a[href*="/member/"]').count(), 0, 'The homepage introduces the club before asking for an application');
  assert.deepEqual(await features.locator('.editorial-pair-title').allInnerTexts(), selected.map(project => editorialText(project.name)));
  assert.equal(await page.locator('.home-reading .editorial-pair-title a, .home-community-project h3 a, .home-places h3 a:not(.home-place-partner-link)').count(), 0,
    'Project and venue titles do not link to their own pages');
  const house = page.locator('#rec2340799251');
  assert.equal(await house.getByRole('heading', { name: 'Дом A–House', exact: true }).count(), 1);
  assert.equal(await house.getByRole('link', { name: 'Т‑Банк, генеральный партнер Дома A–House', exact: true }).getAttribute('href'),
    'https://www.tbank-online.com/');
  for (const project of selected) {
    const action = features.getByRole('link', { name: project.overviewLinkLabel, exact: true });
    const href = project.href.replace('@@ROOT@@', base);
    assert.equal(await action.getAttribute('href'), href);
    assert.equal(await features.locator('a[href="' + href + '"]').count(), 1);
  }
  const portfolios = selected.find(project => project.feature?.portfolios).feature.portfolios;
  assert.deepEqual(await features.locator('.home-project-portfolios h4 a').evaluateAll(links => links.map(link => link.href)), portfolios.map(item => item.href));
  const editions = page.locator('section[aria-labelledby="collection-editions"]');
  await editions.locator('.home-press-release video').waitFor();
  assert.equal(await editions.locator('.press-friend-issue').count(), 0);
  const issueLink = editions.getByRole('link', {name: 'О выпуске и где его найти', exact: true});
  assert.equal(await issueLink.locator('.external-link-mark').count(), 0);
  const issueURL = await issueLink.evaluate(link => link.href);
  await activate(issueLink);
  await page.waitForURL(issueURL);
  await page.locator('.press-release video').waitFor();
  await page.goBack();
  await page.waitForURL(url);
  await issueLink.waitFor({state:'visible'});
  await page.goto(url + '#home-press-issue');
  await page.waitForURL(url + 'press/a-build/');
  const issue = page.locator('.publication-reader');
  await issue.getByRole('heading', {name: 'A–Build о новом Доме A–House', level: 1}).waitFor();
  await issue.getByRole('img', {name: 'Экземпляры газеты A–Build в черной стойке'}).evaluate(image => image.decode());
  const announcement = issue.getByRole('link', {name: /О выпуске A–Build в Telegram/});
  assert.equal(await announcement.getAttribute('href'), 'https://t.me/ahouseproject/10610');
  assert.equal(await announcement.locator('.external-link-mark').getAttribute('aria-hidden'), 'true');
  await page.goto(url + 'press/#a-build', {waitUntil: 'commit'});
  await page.waitForURL(url + 'press/a-build/');
  await page.goto(url);
  const archiveLink = editions.getByRole('link', {name:'Архив печатных номеров', exact:true});
  assert.equal(await archiveLink.evaluate(link => link.href), url + 'press/#print-archive');
  assert.equal(await page.locator('#program + section[aria-labelledby="a-news"] + .home-friend-promo').count(), 1,
    'The journal follows events and precedes the subscription');
  assert.equal((await page.locator('#media .editorial-pair-title').innerText()).replaceAll('\u00ad', '').replace(/\s+/g, ' '), 'Издательство A–Press');
  assert.equal(await page.locator('main .home-editions, main .print-issue, main .press-book').count(), 0);
  const chooseBooks = editions.getByRole('link', {name:'Книги A–Press'});
  await activate(chooseBooks);
  await page.waitForURL(url + 'press/#books');
  const bookshelf = page.getByRole('region', {name:'Книги A–Press'});
  await bookshelf.getByRole('heading', {name:'Книги A–Press', level:2}).waitFor();
  const bookTitles = await bookshelf.locator('.press-book-title').allInnerTexts();
  assert.deepEqual(bookTitles.map(title => title.replace(/\s+/gu, ' ')), bookCatalog.map(book => editorialText(book.title)));
  assert.deepEqual(await bookshelf.locator('.press-book-link').evaluateAll(links => links.map(link => link.href)),
    bookCatalog.map(book => url + 'press/books/' + book.slug + '/'));
  await page.goBack();
  await page.waitForURL(url);
  await chooseBooks.waitFor({state:'visible'});
  await page.waitForFunction(link => document.activeElement === link, await chooseBooks.elementHandle());
  const periodicalProjects = projects.filter(project => project.overview === 'editions');
  for (const work of projects.filter(project => project.overview !== 'editions')
    .flatMap(project => (project.works || []).map(work => ({...work, href: work.href || project.href})))) {
    const example = page.locator('.project-examples a').filter({hasText: editorialText(work.title)});
    const story = journalStories.find(entry => entry.source === work.href);
    const href = story ? base + 'news/' + story.slug + '/' : work.href.replace('@@ROOT@@', base);
    assert.equal(await example.getAttribute('href'), href);
  }
  const gatherings = page.locator('#gatherings');
  const forum = gatherings.locator('article').filter({has: page.getByRole('heading', {name:'A–Forum', exact:true})});
  const festival = gatherings.locator('article').filter({has: page.getByRole('heading', {name:'A–Fest', exact:true})});
  assert.equal(await gatherings.locator('a[href$="/calendar/#past"]').count(), 0);
  assert.equal(await gatherings.locator('h3 a').count(), 0, 'The project names introduce their articles');
  const forum2026 = forum.getByRole('listitem').filter({has: page.locator('time[datetime="2026-11-12"]')});
  const festival2026 = festival.getByRole('listitem').filter({has: page.locator('time[datetime="2026-05-21"]')});
  assert.equal(await forum2026.getByRole('link', {name:'Программа A–Forum 2026'}).getAttribute('href'), 'https://news.ahouseproject.com/forum/');
  assert.equal(await forum2026.getByRole('link', {name:/Итоги первого форума/}).getAttribute('href'), 'https://t.me/ahouseproject/10590');
  assert.equal(await festival2026.getByRole('link').first().getAttribute('href'), base + 'a-fest/2026/');
  assert.equal(await festival2026.getByRole('link', {name:'Выставка и программа A–Fest 2026'}).count(), 1);
  assert.equal(await festival2026.getByRole('link', {name:/Фоторепортаж со второго фестиваля/}).getAttribute('href'), 'https://t.me/ahouseproject/7777');
  assert.equal(await festival.getByRole('link', {name:'Фестиваль по годам'}).getAttribute('href'), base + 'a-fest/');
  for (const feature of await features.all()) {
    const image = await feature.locator('img').first().boundingBox();
    const title = await feature.locator('.editorial-pair-title').boundingBox();
    const description = await feature.locator('.project-intro').boundingBox();
    assert.ok(image.width > 0 && image.height > 0, 'Reserve the space for each photograph before scrolling to it');
    assert.ok(Math.abs(title.x - image.x) < 2 && title.y + title.height <= image.y + 1);
    assert.ok(mobile ? description.y + description.height <= image.y + 1 : Math.abs(description.y - image.y) < 2);
  }
  await page.goto(url + '#project-stories');
  await page.getByRole('heading', { name: 'A–Index', exact: true }).waitFor();
  assert.equal(await page.locator('#overview').getAttribute('data-view'), 'overview');
  await page.goto(url + '#collection-gatherings');
  assert.ok(await forum.isVisible());
  assert.equal(await page.locator('#overview').getAttribute('data-view'), 'overview');
  await page.goto(url + '#a-industry');
  await page.waitForFunction(() => {
    const { top } = document.getElementById('a-industry').getBoundingClientRect();
    return top >= 0 && top < innerHeight / 2;
  });
  await page.goto(url);
  await activate(page.locator('.site-menu-toggle'));
  await activate(page.locator('#site-navigation a[href="#projects"]'));
  await page.waitForURL(url + '#projects');
  assert.equal(await page.locator('#projects .home-project-row:visible').count(), projects.length);
  const chooseForum = page.locator('#projects .home-project-row[href$="a-forum/"]');
  await activate(chooseForum);
  await page.waitForURL(url + 'a-forum/');
  await page.getByRole('heading', { level: 1, name: 'A–Forum', exact: true }).waitFor();
  assert.equal(await page.locator('main time').getAttribute('datetime'), '2026-11-12');
  assert.equal(await page.locator('#materials').getByRole('link', { name: 'Программа', exact: true }).getAttribute('href'), 'https://news.ahouseproject.com/forum/');
  await page.goBack();
  await page.waitForURL(url + '#projects');
  await page.waitForFunction(link => document.activeElement === link, await chooseForum.elementHandle());
  await activate(page.locator('#projects .home-project-row[href$="a-fest/"]'));
  await page.waitForURL(url + 'a-fest/');
  await page.getByRole('heading', { level: 1, name: 'A–Fest', exact: true }).waitFor();
  assert.deepEqual(await page.locator('.fest-archive h3').allTextContents(), ['A–Fest 2026', 'A–Fest 2024']);
  const festivalYears = page.getByRole('navigation', { name: 'Годы фестиваля' });
  for (const year of ['2026', '2024']) {
    const headingId = 'a-fest-' + year;
    await activate(festivalYears.getByRole('link', { name: year, exact: true }));
    await page.waitForURL(url + 'a-fest/#' + headingId);
    const edition = page.locator('.fest-edition[aria-labelledby="' + headingId + '"]');
    assert.equal(await edition.locator('figure:has(figcaption) img[alt]').count(), 2);
    assert.ok(await edition.locator('h4').count() >= 3);
    await activate(edition.getByRole('link', { name: 'Выставка и программа A–Fest ' + year }));
    const storyURL = url + 'a-fest/' + year + '/';
    await page.waitForURL(storyURL);
    await page.getByRole('heading', { level: 1, name: 'A–Fest ' + year }).waitFor();
    assert.ok(await page.locator('.fest-story-photo').evaluateAll(figures => figures.every(figure => {
      const photo = figure.querySelector('img').getBoundingClientRect();
      const caption = figure.querySelector('figcaption').getBoundingClientRect();
      return photo.width > 0 && photo.height > 0 && Math.abs(photo.width - caption.width) <= 1;
    })), 'Each festival photo reserves space for the image and its caption before scrolling');
    const chapter = year === '2024' ? '#exhibition' : '#gorod';
    const contents = page.getByRole('navigation', { name: 'Содержание A–Fest ' + year });
    await activate(contents.locator('a[href="' + chapter + '"]'));
    await page.waitForURL(storyURL + chapter);
    await page.waitForFunction(id => {
      const top = document.querySelector(id + ' h2').getBoundingClientRect().top;
      return top >= 0 && top < innerHeight / 2;
    }, chapter);
    assert.ok(await page.locator(chapter + ' figure:has(figcaption) img[alt]').count() > 0);
    await page.goBack();
    await page.waitForURL(storyURL);
    await page.goBack();
    await page.waitForURL(url + 'a-fest/#' + headingId);
    await page.goBack();
    await page.waitForURL(url + 'a-fest/');
  }
  assert.ok(await page.getByText('Идея программы', { exact: true }).isVisible());
  assert.equal(await page.getByRole('link', { name: 'Каталог', exact: true }).getAttribute('href'), 'https://aindexproject.com/fest/#catalog');
  assert.equal(await page.getByRole('link', { name: 'Обсудить партнерство', exact: true }).getAttribute('href'), 'mailto:partners@ahouseproject.com?subject=A%E2%80%93Fest%202027');
  await page.goBack();
  await page.waitForURL(url + '#projects');
  await page.goto(url + '#a-fest');
  assert.ok(await festival.isVisible(), 'The published festival fragment still works');
  await page.goto(url + '#a-forum');
  assert.equal(await forum.getByRole('link', { name: 'Темы и материалы форума' }).getAttribute('href'), base + 'a-forum/');
  await page.goto(url + '#projects');
  assert.equal(await page.locator('#projects a[href$="special_projects/"]').count(), 0);
  const press = page.locator('#a-media .home-project-row[href$="/press/"]');
  await activate(press);
  await page.waitForURL(url + 'press/');
  assert.match(await page.getByRole('heading', {level: 1}).innerText(), /A–Press/);
  assert.equal(await page.locator('main #books .press-book').count(), bookCatalog.length);
  const current = page.locator('#current-issues');
  assert.ok(await current.locator('.home-action').evaluate(action =>
    action.previousElementSibling?.matches('p') && action.nextElementSibling?.matches('.press-friend-issues')
  ), 'A–Friend subscription conditions follow the subscription description, above the issue examples');
  const latestIssues = printCatalog.filter(series => series.latest)
    .sort((a, b) => b.latest.published.localeCompare(a.latest.published));
  const issueTitles = await current.locator('.press-friend-issue h3').allTextContents();
  const plainText = text => text.replaceAll('\u00ad', '').replace(/\s+/g, ' ').trim();
  assert.deepEqual(issueTitles.map(plainText), latestIssues.map(({edition, latest}) => plainText(edition + ' № ' + latest.number + ' ' + latest.topic)));
  assert.deepEqual(await current.locator('.press-friend-issue .home-kicker time').evaluateAll(dates => dates.map(date => date.dateTime)),
    latestIssues.map(({latest}) => latest.published));
  assert.deepEqual(await current.locator('.press-issue-copy .press-page-links a time').evaluateAll(dates =>
    dates.map(date => [date.dateTime, date.closest('a').href])),
  latestIssues.flatMap(({latest}) => latest.article?.announcement
    ? [[latest.article.announcement.date, latest.article.announcement.href]] : []));
  assert.deepEqual(await current.locator('.press-issue-cover').evaluateAll(images => images.map(image => image.src)),
    latestIssues.filter(({latest}) => latest.cover).map(({latest}) => new URL(latest.cover.src, url).href));
  if (!mobile) {
    const rowTops = await current.locator('.press-friend-issue').evaluateAll(issues => issues.map(issue => issue.getBoundingClientRect().top));
    assert.ok(rowTops.every((top, index) => index % 2 === 0 || Math.abs(top - rowTops[index - 1]) < 1),
      'Fresh issues share a row in pairs on wide screens');
  }
  const periodicals = page.locator('#periodicals');
  const motionWasReduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  await page.emulateMedia({reducedMotion: 'no-preference'});
  for (const media of await periodicals.locator('[data-press-motion]').all()) {
    const image = media.locator('img');
    const start = media.getByRole('button', {name: /^Смотреть анимацию/});
    const stop = media.getByRole('button', {name: /^Остановить анимацию/});
    const motion = await media.getAttribute('data-press-motion');
    await media.evaluate(element => element.scrollIntoView({block: 'center', behavior: 'instant'}));
    await stop.waitFor();
    assert.equal(await image.getAttribute('src'), motion);
    assert.equal((await stop.innerText()).trim(), '');
    await activate(stop);
    const still = await image.getAttribute('src');
    assert.ok(still.includes('/stills/'));
    await activate(start);
    assert.equal(await image.getAttribute('src'), motion);
    await activate(stop);
    assert.equal(await image.getAttribute('src'), still);
  }
  await page.emulateMedia({reducedMotion: motionWasReduced ? 'reduce' : 'no-preference'});
  const aBuild = periodicals.locator('.home-edition-brief').filter({has: page.getByRole('heading', {name: 'Газета A–Build', exact: true})});
  assert.equal(await aBuild.getByRole('link', {name: 'О новом Доме A–House', exact: true}).evaluate(link => link.href), url + 'press/a-build/');
  assert.equal(await aBuild.getByRole('img').count(), 0);
  assert.deepEqual((await periodicals.locator('.home-edition-brief h3').allTextContents()).map(plainText).filter(name => name !== 'Газета A–Build'),
    periodicalProjects.map(project => editorialText(project.name)));
  for (const series of printCatalog) {
    const destination = new URL('press/#' + (series.archiveAnchor || series.seriesId), url);
    assert.ok(await periodicals.locator('a[href="' + destination.pathname + destination.hash + '"]').first().isVisible());
  }
  for (const project of periodicalProjects) {
    for (const work of project.works) {
      const example = periodicals.locator('.project-examples a').filter({hasText: editorialText(work.title)});
      assert.equal(await example.getAttribute('href'), (work.href || project.href).replace('@@ROOT@@', new URL(url).pathname));
    }
  }
  assert.equal(await periodicals.locator('a[href="#distribution"]').count(), 0);
  const mediaKitFile = 'media/press/a-press-media-kit.pdf';
  const mediaKitLink = periodicals.getByRole('link', {name: /^Медиакит A–Press/});
  assert.equal(await mediaKitLink.getAttribute('href'), new URL(mediaKitFile, url).pathname);
  assert.equal(plainText(await mediaKitLink.locator('small').innerText()),
    plainText(pdfMetadata((await stat(path.join(projectRoot, mediaKitFile))).size)));
  const focusKit = periodicals.locator('#a-focus .press-file');
  assert.match(plainText(await focusKit.innerText()), /Условия и стоимость выпуска A–Focus\s+PDF\s+·\s+\d+(,\d+)?\s+МБ/);
  assert.equal(await focusKit.getAttribute('href'), new URL('media/press/a-focus-media-kit.pdf', url).pathname);
  const publisherContents = page.getByRole('navigation', {name:'Разделы издательства'});
  const booksTab = publisherContents.getByRole('link', {name:'Книги A–Press', exact:true});
  const archiveTab = publisherContents.getByRole('link', {name:'Архив печатных номеров', exact:true});
  for (const link of [booksTab, archiveTab]) {
    assert.equal(await link.evaluate(anchor => getComputedStyle(anchor).textDecorationLine),
      'underline', 'Publisher contents links are recognizable without hover');
  }
  await booksTab.scrollIntoViewIfNeeded();
  const booksTop = (await booksTab.boundingBox()).y;
  await activate(booksTab);
  await page.waitForURL(url + 'press/#books');
  await bookshelf.getByRole('heading', {name:'Книги A–Press', level:2}).waitFor();
  for (const book of bookCatalog) {
    const title = editorialText(book.title);
    const coverDescription = editorialText(book.image.alt);
    const bookLink = bookshelf.getByRole('link', {name:title, exact:true});
    await bookLink.scrollIntoViewIfNeeded();
    const image = bookLink.getByRole('img', {name:coverDescription});
    await activate(mobile ? image : bookLink);
    await page.waitForURL(url + 'press/books/' + book.slug + '/');
    await page.getByRole('heading', {name:title, level:1, exact:true}).waitFor();
    const bookPage = page.locator('.press-book-detail');
    await bookPage.getByRole('img', {name:coverDescription}).evaluate(image => image.decode());
    const spreads = bookPage.locator('.book-preview a');
    assert.ok(plainText(await spreads.innerText()).startsWith(editorialText(book.linkLabel)));
    assert.equal(await spreads.evaluate(link => link.href), book.href);
    if (book.metadata) assert.equal(plainText(await spreads.locator('small').innerText()), editorialText(book.metadata));
    assert.equal(await page.getByRole('link', {name:'К книгам A–Press'}).evaluate(link => link.href), url + 'press/#books');
    await page.goBack();
    await page.waitForURL(url + 'press/#books');
    await page.waitForFunction(link => document.activeElement === link, await bookLink.elementHandle());
  }
  assert.equal(await archiveTab.evaluate(link => link.href), url + 'press/#print-archive');
  await page.goBack();
  await page.waitForURL(url + 'press/');
  await page.waitForFunction(({link, top}) => document.activeElement === link &&
    Math.abs(link.getBoundingClientRect().top - top) < 4, {link: await booksTab.elementHandle(), top: booksTop});
  await activate(archiveTab);
  await page.waitForURL(url + 'press/#print-archive');
  const printArchive = page.locator('#print-archive');
  await printArchive.getByRole('heading', {name:'Архив печатных номеров', level:2}).waitFor();
  assert.equal(await booksTab.evaluate(link => link.href), url + 'press/#books');
  assert.equal(await printArchive.locator('.press-book').count(), 0);
  assert.ok(await printArchive.getByRole('heading',{name:'Газета A–News', exact:true}).isVisible());
  assert.ok(await printArchive.locator('#a-focus-archive').isVisible());
  const issueCards = printArchive.locator('.print-issue');
  assert.ok(await page.locator('main .press-file').evaluateAll(links => links.every(link => {
    const action = link.querySelector('.press-file-label');
    const format = link.querySelector('small');
    return action && format && action.textContent === action.textContent.trim() &&
      getComputedStyle(action).textDecorationLine.includes('underline') &&
      getComputedStyle(link).textDecorationLine === 'none' && getComputedStyle(format).textDecorationLine === 'none';
  })), 'PDF labels end at the final letter and the file metadata is outside the underline');
  assert.deepEqual(await issueCards.evaluateAll(items => items.map(item => [...item.querySelectorAll('a')].map(link => link.pathname.split('/').pop()))),
    printCatalog.flatMap(edition => edition.issues.map(issue => issue.files.map(file => file.name))),
    'Every archived issue offers the corresponding files in reading order');
  await activate(printArchive.getByRole('navigation', { name: 'Издания в архиве' }).getByRole('link', { name: 'A–Kids', exact: true }));
  await page.waitForURL(url + 'press/#a-kids');
  const newestKids = printCatalog.find(edition => edition.seriesId === 'a-kids').issues[0];
  assert.equal(await page.locator('#a-kids .print-issue').first().getAttribute('id'), newestKids.id);
  assert.equal(await page.locator('#' + newestKids.id + ' a[href$=".pdf"]').count(), 2, 'Children and adults can both read the newest open A–Kids');
  await page.goBack();
  await page.waitForURL(url + 'press/#print-archive');
  await page.goBack();
  await page.waitForURL(url + 'press/');
  await page.goBack();
  await page.waitForFunction(() => document.activeElement?.matches('#a-media .home-project-row[href$="/press/"]'));
  await activate(page.locator('.home-project-navigation a[href="#a-media"]'));
  await page.waitForURL(url + '#a-media');
  const register = page.locator('#a-media .home-project-entries');
  assert.ok(await register.isVisible());
  await activate(register.getByRole('link', { name: /Газета\s+A–Sport/ }));
  await page.waitForURL(url + 'press/#a-sport');
  assert.ok(await page.locator('#a-sport-02').isVisible());
  for (const [bookmark, destination, content] of [
    ['press/archive/', 'press/#print-archive', '#print-archive h2'],
    ['press/archive/#a-sport-01', 'press/#a-sport-01', '#a-sport-01 .press-file'],
    ['press/#a-kids', 'press/#a-kids', '#a-kids-heading'],
    ['press/#books', 'press/#books', '#books h2'],
    ['press/#books-heading', 'press/#books-heading', '#books h2'],
    ['press/books/', 'press/#books', '#books h2'],
    ['#home-books', 'press/#books', '#books h2'],
    ['#issue-a-sport', 'press/#a-sport-02', '#a-sport-02 .press-file']
  ]) {
    await page.goto(url + bookmark);
    await page.waitForURL(url + destination);
    await page.locator(content).first().waitFor();
    if (destination.includes('#')) {
      await page.waitForFunction(() => {
        const target = document.getElementById(location.hash.slice(1));
        return target && Math.abs(target.getBoundingClientRect().top) < innerHeight / 3;
      });
    }
  }
}

async function checkFooterDocuments(page, mobile) {
  const cases = [
    ['', 'agreement', /Пользовательское соглашение/],
    ['calendar/archaeology-of-the-future/', 'politic_a-com', /Политика в отношении обработки персональных данных/i],
    ['agreement/', 'rules', /Правила пользования клубным пространством/i],
    ['a_pass/', 'agreement2', /согласие пользователя на обработку персональных данных/i]
  ];
  for (const [from, slug, title] of cases) {
    const origin = url + from + '#footer-documents';
    await page.goto(origin);
    const footer = page.locator('#t-footer');
    const documents = footer.getByRole('navigation', { name: 'Документы' });
    const links = documents.getByRole('link');
    assert.equal(await links.count(), 4);
    for (const link of await links.all()) assert.ok(await link.isVisible());
    assert.ok(await footer.getByRole('heading', {name: 'Реквизиты'}).isVisible());
    const registry = footer.locator('.footer-registration');
    assert.equal(await registry.getByRole('link').count(), 0);
    const rows = await registry.locator('div').evaluateAll(async items => {
      items[0].getBoundingClientRect();
      await document.fonts.ready;
      // Baseline-aligned text can have different box tops when glyph metrics differ.
      const marker = document.createElement('span');
      marker.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      return items.map(row => {
        const label = row.querySelector('dt');
        const value = row.querySelector('dd');
        const labelMarker = label.insertBefore(marker.cloneNode(), label.firstChild);
        const valueMarker = value.insertBefore(marker.cloneNode(), value.firstChild);
        const measurement = {
          labelBaseline: labelMarker.getBoundingClientRect().bottom,
          valueBaseline: valueMarker.getBoundingClientRect().bottom,
          valueLeft: value.getBoundingClientRect().left
        };
        labelMarker.remove();
        valueMarker.remove();
        const range = document.createRange();
        range.selectNodeContents(value);
        measurement.valueLines = range.getClientRects().length;
        return measurement;
      });
    });
    assert.ok(rows.every(row => Math.abs(row.labelBaseline - row.valueBaseline) < 1),
      'Registration labels and values must share a line at ' + page.viewportSize().width + ' px on ' + origin + ': ' + JSON.stringify(rows));
    assert.ok(Math.abs(rows[0].valueLeft - rows[1].valueLeft) < 1);
    assert.ok(rows.every(row => row.valueLines === 1), 'Registration numbers must stay whole on ' + origin);
    assert.equal(await footer.locator('.footer-channels a').count(), 3);
    assert.ok(await footer.locator('.footer-wordmark img').isVisible());
    assert.ok(await footer.getByRole('radio', {name: 'Как в системе'}).isVisible());
    const opener = documents.locator('a[href$="/' + slug + '/"]');
    await opener.scrollIntoViewIfNeeded();
    const previousTop = (await opener.boundingBox()).y;
    if (mobile) await opener.tap();
    else await opener.press('Enter');
    await page.waitForURL(url + slug + '/');
    const main = page.getByRole('main');
    assert.match((await main.getByRole('heading', { level: 1 }).innerText()).replace(/\s+/g, ' '), title);
    if (slug === 'agreement') assert.ok((await main.innerText()).length > 20000);
    await page.goBack();
    await page.waitForURL(origin);
    const href = await opener.evaluate(link => link.href);
    await page.waitForFunction(href => document.activeElement?.href === href &&
      document.activeElement.closest('#footer-documents'), href);
    assert.ok(Math.abs((await opener.boundingBox()).y - previousTop) < 4, 'Back restores the originating document link');
  }
}

async function checkSiteMapMarkAlignment(toggle) {
  await toggle.evaluate(() => document.fonts.ready);
  const screenshot = await toggle.screenshot({ scale: 'css' });
  const offset = await toggle.evaluate(async (button, encoded) => {
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], {type: 'image/png'}));
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const origin = button.getBoundingClientRect().left;
    const inkCentre = rect => {
      const left = Math.max(0, Math.ceil(rect.left - origin));
      const right = Math.min(canvas.width, Math.ceil(rect.right - origin));
      let first = canvas.height, last = -1;
      for (let y = 0; y < canvas.height; y++) {
        for (let x = left; x < right; x++) {
          const index = 4 * (y * canvas.width + x);
          const red = pixels[index], green = pixels[index + 1], blue = pixels[index + 2];
          // Measure only the neutral ink of the label and indicator.
          if (Math.max(red, green, blue) - Math.min(red, green, blue) > 24 || Math.abs(red - pixels[0]) < 96) continue;
          first = Math.min(first, y);
          last = y;
          break;
        }
      }
      if (last < first) throw Error('Expected visible ink in the site map label and mark');
      return (first + last) / 2;
    };
    const label = button.firstElementChild.firstChild;
    const letter = document.createRange();
    letter.setStart(label, label.length - 1);
    letter.setEnd(label, label.length);
    return inkCentre(button.lastElementChild.getBoundingClientRect()) - inkCentre(letter.getBoundingClientRect());
  }, screenshot.toString('base64'));
  assert.ok(Math.abs(offset) <= 1, `The site map mark must align with the final lowercase letter (offset ${offset}px)`);
}

async function checkEnlargedMenu(page) {
  await page.goto(url);
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  const toggle = page.locator('.site-menu-toggle');
  const wordmark = page.locator('.home-wordmark img');
  const originalWidth = await wordmark.evaluate(el => el.getBoundingClientRect().width);
  assert.ok(originalWidth >= 90, 'Enlarging text must leave a legible wordmark');
  await checkSiteMapMarkAlignment(toggle);
  await toggle.press('Enter');
  await checkSiteMapMarkAlignment(toggle);
  const menu = page.locator('#site-navigation');
  assert.ok(await menu.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'All menu columns must fit on the enlarged narrow screen');
  assert.equal(await wordmark.evaluate(el => el.getBoundingClientRect().width), originalWidth);
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: viewport.width, height: 520 });
  const menuLinks = await menu.locator('.site-menu-grid a:visible').all();
  const previousTab = useWebKit && process.platform === 'darwin' ? 'Alt+Shift+Tab' : 'Shift+Tab';
  await menuLinks.at(-1).focus();
  for (const link of menuLinks.slice(0, -1).reverse()) {
    await page.keyboard.press(previousTab);
    assert.ok(await link.evaluate(async anchor => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const {x, y, width, height} = anchor.getBoundingClientRect();
      return anchor === document.activeElement && anchor.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    }), `The search form must not obscure focus on ${await link.innerText()}`);
  }
  await page.setViewportSize(viewport);
  const officeLink = menu.getByRole('link', { name: /Написать на почту/ });
  assert.ok(await officeLink.isVisible());
  assert.equal(await officeLink.getAttribute('href'), await page.locator('.home-footer-office a').getAttribute('href'));
  await page.keyboard.press('Escape');
  const documents = page.getByRole('navigation', { name: 'Документы' });
  await documents.scrollIntoViewIfNeeded();
  assert.equal(await documents.getByRole('link').count(), 4);
  assert.ok(await documents.getByRole('link').last().isVisible());
  const numbersFit = await page.locator('.footer-registration dd').evaluateAll(async values => {
    await document.fonts.ready;
    return values.every(value => {
      const range = document.createRange();
      range.selectNodeContents(value);
      const lines = range.getClientRects();
      return lines.length === 1 && lines[0].right <= value.closest('dl').getBoundingClientRect().right + 1;
    });
  });
  assert.ok(numbersFit, 'Both registration numbers must fit at 320px and 200% text');

  await page.goto(url);
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  await page.evaluate(() => document.fonts.ready);
  const vacancies = page.locator('.home-ways a[href="#industry"]');
  await vacancies.evaluate(el => el.scrollIntoView({block: 'center'}));
  const lastWord = await vacancies.evaluate(el => {
    const text = el.firstChild;
    const word = 'вакансию';
    const start = text.textContent.indexOf(word);
    const range = document.createRange();
    range.setStart(text, start);
    range.setEnd(text, start + word.length);
    const rect = range.getBoundingClientRect();
    return {x: rect.x + rect.width / 2, y: rect.y + rect.height / 2};
  });
  await page.mouse.click(lastWord.x, lastWord.y);
  await page.waitForURL(url + '#industry');

  await page.goto(url + 'press/#a-sport');
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  await page.locator('#a-sport').evaluate(el => el.scrollIntoView({block: 'start'}));
  await page.waitForFunction(() => {
    const header = document.querySelector('#t-header').getBoundingClientRect();
    return scrollY > innerHeight && Math.abs(header.top) < 1 &&
      document.querySelector('#a-sport').getBoundingClientRect().top >= header.bottom - 1;
  });
  const readingPosition = await page.evaluate(() => scrollY);
  await toggle.evaluate(el => el.focus({preventScroll:true}));
  await page.keyboard.press('Enter');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Escape');
  assert.ok(await toggle.evaluate(el => el === document.activeElement));
  assert.ok(Math.abs(await page.evaluate(() => scrollY) - readingPosition) < 2,
    'Opening the mobile menu and closing it must preserve the position in the issue archive');

  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.style.fontSize = '200%';
  }, { once: true }));
  for (const [path, title] of [
    ['press/', /A–Press/],
    ['press/#print-archive', /A–Press/],
    ['press/#books', /A–Press/],
    ...bookCatalog.map(book => ['press/books/' + book.slug + '/', editorialText(book.title)])
  ]) {
    await page.goto(url + path);
    await page.getByRole('heading', {level:1, name:title}).waitFor();
    const context = path.startsWith('press/books/') ? page.getByRole('link', {name:'К книгам A–Press'})
      : page.getByRole('navigation', {name:'Разделы издательства'});
    assert.ok(await context.isVisible());
    assert.ok(await page.evaluate(async () => {
      await document.fonts.ready;
      return document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1;
    }), path + ' must fit at 320px and 200% text');
  }
  for (const [path, content] of [
    ['news/', 'h1,h2,h3,figcaption,.journal-summary,time'],
    ['a-index/', 'h1,h2,h3,figcaption,p,dt,dd,a']
  ]) {
    await page.goto(url + path);
    const fitsViewport = await page.getByRole('main').evaluate(async (main, selector) => {
      await document.fonts.ready;
      const edge = document.documentElement.clientWidth;
      const fits = rect => rect.width === 0 || (rect.left >= 0 && rect.right <= edge + 1);
      const range = document.createRange();
      const textFits = [...main.querySelectorAll(selector)].every(node => {
        range.selectNodeContents(node);
        return [...range.getClientRects()].every(fits);
      });
      return textFits && [...main.querySelectorAll('img')].every(img => fits(img.getBoundingClientRect()));
    }, content);
    assert.ok(fitsViewport, path + ' text, image and link boundaries must fit at 320px and 200% text');
  }
  for (const bookmark of ['about/#principles', 'calendar/#past']) {
    await page.goto(url + bookmark);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => {
      const title = document.querySelector('main :target h2');
      if (!title) return false;
      const top = title.getBoundingClientRect().top;
      const header = document.querySelector('#t-header').getBoundingClientRect();
      return top >= header.bottom - 1 && top < innerHeight - 24;
    });
  }
  await page.goto(url + 'special_projects/#rec2308379591');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => {
    const contact = document.querySelector('main a:target');
    if (!contact || contact.getAttribute('href') !== 'mailto:partners@ahouseproject.com') return false;
    const link = contact.getBoundingClientRect();
    const header = document.querySelector('#t-header').getBoundingClientRect();
    return link.top >= header.bottom - 1 && link.bottom <= innerHeight;
  });
}

async function checkEditorialGrouping(page) {
  await page.goto(url);
  const mobile = page.viewportSize().width < 600;
  if (mobile) {
    const viewport = page.viewportSize();
    const menu = page.locator('.site-menu-toggle');
    const largerText = await page.addStyleTag({content: 'html { font-size: 200% !important; }'});
    try {
      await page.setViewportSize({width: 320, height: viewport.height});
      await menu.tap();
      const publisher = page.locator('#site-navigation').getByRole('link', {name:'Издательство', exact:true});
      assert.equal(await publisher.evaluate(link => link.href), url + 'press/');
      assert.ok(await publisher.evaluate(async item => {
        await document.fonts.ready;
        const range = document.createRange();
        range.selectNodeContents(item);
        const lines = [...range.getClientRects()].filter(rect => rect.width > 0);
        return lines.length > 0 && lines.every(rect => rect.left >= 0 && rect.right <= document.documentElement.clientWidth);
      }), 'The publisher link remains readable at 320px and 200% text');
    } finally {
      if (await menu.getAttribute('aria-expanded') === 'true') await menu.tap();
      await largerText.evaluate(style => style.remove());
      await page.setViewportSize(viewport);
    }
  }
  await page.goto(url);
  const festival = page.locator('.home-gathering').filter({ hasText: 'A–Fest' });
  const countLines = await festival.locator('p').last().evaluate(async el => {
    await document.fonts.ready;
    const text = el.firstChild;
    const y = offset => {
      const range = document.createRange();
      range.setStart(text, offset);
      range.setEnd(text, offset + 1);
      return range.getBoundingClientRect().top;
    };
    return [...text.textContent.matchAll(/(\d+)\s+(архитектурных|экскурсий)/gu)].map(match =>
      Math.abs(y(match.index) - y(match.index + match[0].indexOf(match[2]))));
  });
  assert.equal(countLines.length, 2, 'Check both quantities in the A–Fest announcement');
  assert.ok(countLines.every(delta => delta < 1), 'A quantity must share a line with the start of what it counts');

  const lists = page.locator('.home-season:visible .home-events');
  for (const list of await lists.all()) {
    const section = page.locator('#program');
    const title = await section.getByRole('heading', {name: 'События', level: 2}).boundingBox();
    const feature = section.locator('[data-home-now]');
    if (await feature.isVisible()) {
      const poster = await feature.boundingBox();
      assert.ok(title.y + title.height <= poster.y, 'The section title must introduce the featured event');
      const secondary = list.locator('article:visible').first();
      if (await secondary.count()) assert.ok(poster.y + poster.height <= (await secondary.boundingBox()).y,
        'The smaller events must follow the featured event');
    }
    const baselines = await list.evaluate(el => {
      if (!matchMedia('(min-width:48.001em)').matches) return [];
      const pair = [...el.children].filter(card => !card.hidden).slice(0, 2);
      if (!pair.length) return [];
      const metrics = document.createElement('canvas').getContext('2d');
      return pair.map(card => card.querySelector('h3')).map(heading => {
        const text = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT).nextNode();
        const firstLetter = document.createRange();
        firstLetter.setStart(text, 0);
        firstLetter.setEnd(text, 1);
        const style = getComputedStyle(heading);
        metrics.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
        return firstLetter.getBoundingClientRect().top + metrics.measureText(firstLetter.toString()).fontBoundingBoxAscent;
      });
    });
    assert.ok(baselines.every(y => Math.abs(y - baselines[0]) < 1),
      'The first lines of the two smaller event titles must share a text baseline');
    const entries = await list.locator(':scope > article:visible').evaluateAll(cards => cards.map(card => {
      const entry = { top: card.getBoundingClientRect().top, paid: Boolean(card.querySelector('.home-event-amount')) };
      const action = card.querySelector('.home-event-admission');
      const address = card.querySelector('.home-detail');
      const description = address?.getClientRects().length ? address : card.querySelector('.home-event-info > p:last-child');
      if (action && description) {
        entry.endOfCopy = description.getBoundingClientRect().bottom;
        entry.actionGap = action.getBoundingClientRect().top - entry.endOfCopy;
        entry.lineHeight = parseFloat(getComputedStyle(action).lineHeight);
      }
      if (!entry.paid) return entry;
      const price = card.querySelector('.home-event-amount');
      if (!price || !description) return entry;
      const text = document.createRange();
      const walker = document.createTreeWalker(price, NodeFilter.SHOW_TEXT);
      const lines = [];
      for (let word = walker.nextNode(); word; word = walker.nextNode()) {
        text.selectNodeContents(word);
        lines.push(...[...text.getClientRects()].filter(rect => rect.width > 0));
      }
      if (!lines.length) return entry;
      return { ...entry, regular: getComputedStyle(price).fontWeight === getComputedStyle(price.parentElement).fontWeight,
        endOfCopy: description.getBoundingClientRect().bottom,
        priceTop: lines[0].top, priceBottom: lines.at(-1).bottom, sameLine: lines.every(rect => Math.abs(rect.top - lines[0].top) < 1) };
    }));
    for (const [index, entry] of entries.entries()) {
      if (entry.actionGap !== undefined) {
        assert.ok(entry.actionGap >= 0 && entry.actionGap <= entry.lineHeight,
          'Booking must sit directly below its own description even when the adjacent card is taller');
      }
      if (!entry.paid) continue;
      assert.ok(entry.regular, 'An amount must share the weight of its booking label');
      assert.ok(entry.sameLine && entry.priceTop > entry.endOfCopy, 'Each price belongs on a separate, unbroken line under its description');
      const next = entries[index + 1];
      if (!next) continue;
      if (Math.abs(entry.top - next.top) >= 1) {
        assert.ok(next.top - entry.priceBottom > entry.priceTop - entry.endOfCopy, 'A price must be closer to its own event than the next one');
      }
    }
  }

  await page.goto(url + 'press/#current-issues');
  const coveredIssues = page.locator('#current-issues .press-friend-issue:has(> img)');
  const groups = await coveredIssues.evaluateAll(async issues => {
    await document.fonts.ready;
    return issues.map(issue => {
      const cover = issue.querySelector('.press-issue-cover').getBoundingClientRect();
      const label = issue.querySelector('.home-kicker');
      const date = label.getBoundingClientRect();
      const title = issue.querySelector('h3').getBoundingClientRect();
      return { width: cover.width, height: cover.height, coverBottom: cover.bottom, dateTop: date.top,
        offset: date.top - cover.top, gap: date.left - cover.right, titleTop: title.top, dateBottom: date.bottom,
        em: parseFloat(getComputedStyle(label).fontSize) };
    });
  });
  for (const group of groups) {
    assert.ok(group.width > 0 && group.height > 0 && group.titleTop >= group.dateBottom - 1);
    const besideCover = Math.abs(group.offset) < group.em && group.gap >= 0 && group.gap <= 2.5 * group.em;
    assert.ok(besideCover || group.coverBottom <= group.dateTop,
      'The issue date and title must sit beside the cover or directly below it');
  }
}

async function checkPublicationEntry(page, mobile) {
  const main = page.getByRole('main');
  for (const path of ['archive/', 'archive/design/']) {
    const missing = await page.goto(url + path);
    assert.equal(missing.status(), 404);
    assert.equal(await main.getByRole('link', { name: 'Поиск по A–House', exact: true }).getAttribute('href'), base + 'search/');
  }
  const activate = link => mobile ? link.tap() : link.press('Enter');
  await activate(main.getByRole('link', { name: 'Поиск по A–House', exact: true }));
  await page.waitForURL(url + 'search/');
  await page.goBack();
  await activate(main.getByRole('link', { name: 'На главную', exact: true }));
  await page.waitForURL(url);

  const about = url + 'about/';
  await page.goto(about);
  const entry = main.getByRole('link', { name: 'Как открылось первое пространство A–House', exact: true });
  const address = url + 'tpost/hf4zfkc051-otkritie-ahouse/';
  assert.equal(await entry.evaluate(link => link.href), address);
  await activate(entry);
  await page.waitForURL(address);
  await main.getByRole('heading', { name: 'Открытие A–House', level: 1, exact: true }).waitFor();
  assert.ok(await main.locator('[itemprop="articleBody"]').isVisible());
  assert.equal(await main.locator('header a').count(), 0, 'The source rubric is article metadata');
  await page.goBack();
  await page.waitForURL(about);
  await page.waitForFunction(href => document.activeElement?.href === href, address);
}

async function checkPublicationReading(page, mobile) {
  await checkPublicationEntry(page, mobile);
  await page.goto(url + 'tpost/svnul2ze71-pervii-vipusk-detskogo-zhurnala-akids-so/');
  const covers = page.getByRole('group', { name: 'Выбрать изображение' }).getByRole('button');
  assert.equal(await covers.count(), 2);
  await covers.nth(1).click();
  await page.waitForFunction(() => {
    const track = document.querySelector('.archive-gallery-track');
    return Math.abs(track.scrollLeft - track.clientWidth) < 2 &&
      document.querySelector('.archive-gallery-controls [role="status"]').textContent === '2 из 2';
  });
  assert.equal(await covers.nth(1).getAttribute('aria-current'), 'true');
  await covers.nth(1).press('Home');
  assert.ok(await covers.first().evaluate(button => button.matches(':focus-visible') && button.getAttribute('aria-current') === 'true'));

  await page.goto(url + 'special_projects/');
  const clients = page.locator('main .partner-client-list');
  assert.ok(await clients.locator('img').evaluateAll(images => images.length > 0 && images.every(image =>
    Number(image.getAttribute('width')) > 0 && Number(image.getAttribute('height')) > 0)),
    'Project logos must reserve their area before the lazy files arrive');
  assert.equal(await clients.getByRole('link').count(), 0);
  assert.equal(await clients.getByRole('img', {name: /.+/}).count(), 12);
  const stories = page.locator('#partner-stories');
  assert.ok(await stories.getByRole('heading', {name:'Совместные проекты', level:2}).isVisible());
  const cases = stories.locator('.partner-case');
  assert.equal(await cases.count(), 6);
  assert.ok(await cases.evaluateAll(items => items.every(item => item.querySelectorAll('a[href]').length === 1)));
  const projects = cases.getByRole('link');
  assert.equal(await projects.nth(0).evaluate(link => link.href), url + 'mts/');
  assert.equal(await projects.nth(1).evaluate(link => link.href), url + 'longevity/');
  assert.equal(await projects.nth(5).evaluate(link => link.href), url + 'tpost/s1n334xh71-sin-nyan-hao-ili-schastlivogo-novogo-god/');
  const otherCases = stories.getByRole('navigation', { name: 'Другие совместные проекты' });
  const pioneer = otherCases.getByRole('link', { name: 'Квартирник Pioneer о проекте OPUS' });
  assert.equal(await pioneer.evaluate(link => link.href), url + 'tpost/r8me79ap71-kvartirnik-pioneer-v-ahouse/');
  await projects.nth(3).focus();
  await page.keyboard.press('Tab');
  const chosen = projects.nth(4);
  const position = await chosen.evaluate(link => ({ address: link.href, top: link.getBoundingClientRect().top }));
  assert.equal(position.address, url + 'tpost/xenjkodze1-ahouse-cosmoscow/');
  assert.ok(await chosen.evaluate(link => document.activeElement === link));
  await page.keyboard.press('Enter');
  await page.waitForURL(position.address);
  await page.goBack();
  await page.waitForFunction(({ address, top }) => document.activeElement?.href === address &&
    Math.abs(document.activeElement.getBoundingClientRect().top - top) <= 2, position);
}

async function checkRentalRequest(page) {
  await page.goto(url + 'partnership/');
  const formats = page.getByRole('navigation', { name: 'Форматы партнерства' });
  assert.equal(await formats.getByRole('link').count(), 5);
  const rental = formats.getByRole('link', { name: 'Аренда пространств' });
  await rental.tap();
  await page.waitForURL(url + 'partnership/#rent');
  await page.locator('.institution-format:has(#rent) a').click();
  await page.locator('a.rental-house-link[href$="/rent/entrepreneur/"]').click();
  await page.locator('#stroganovs a[href*="?space="]').click();
  const form = page.locator('#rental-form');
  await form.waitFor();
  const space = form.locator('[name="space"]');
  assert.equal(await space.inputValue(), 'entrepreneur/stroganovs');
  const date = form.getByLabel('Желаемая дата');
  assert.equal(await date.getAttribute('placeholder'), 'дд.мм.гггг');
  await form.getByRole('button', {name: 'Следующий месяц'}).click();
  const day = form.locator('[data-day]:enabled').first();
  const [year, month, number] = (await day.getAttribute('data-day')).split('-');
  await day.tap();
  assert.equal(await date.inputValue(), [number, month, year].join('.'));
  await form.locator('[name="start"]').fill('14:00');
  await form.locator('[name="end"]').fill('16:00');
  await form.locator('[name="format"]').fill('Лекция');
  const guests = form.locator('[name="guests"]');
  const limit = Number(await guests.getAttribute('max'));
  assert.ok(limit > 0);
  await guests.fill(String(limit + 1));
  await form.locator('[data-prepare]').click();
  const draft = page.locator('[data-rental-draft]');
  assert.ok(!await draft.isVisible());
  await guests.fill('8');
  await date.fill('31.02.2028');
  await form.locator('[data-prepare]').click();
  assert.equal(await date.getAttribute('aria-invalid'), 'true');
  assert.ok(!await draft.isVisible());
  await date.fill(number + month + year);
  await form.locator('[data-prepare]').click();
  await draft.waitFor();
  assert.equal(await date.inputValue(), [number, month, year].join('.'));
  const mail = new URL(await draft.locator('a').getAttribute('href'));
  assert.equal(mail.protocol, 'mailto:');
  assert.equal(mail.pathname, 'event@dom-pred.ru');
  assert.match(mail.searchParams.get('body'), /Зал Строгановых/);
  await space.selectOption('house/salon');
  assert.ok(!await draft.isVisible());
  assert.equal(await guests.inputValue(), '8');
  await form.locator('[data-prepare]').click();
  assert.equal(new URL(await draft.locator('a').getAttribute('href')).pathname, 'hello@ahouseproject.com');
}

async function checkClubApplication(page) {
  for (const bookmark of ['#club', '#rec2309637911']) {
    await page.goto(url + bookmark);
    await page.waitForURL(url + 'club/');
  }
  await page.goto(url);
  await page.locator('#collection-community').getByRole('link', {name:'Программы клуба'}).click();
  await page.waitForURL(url + 'club/');
  await page.getByRole('link', {name:'Программы участия'}).press('Enter');
  await page.waitForURL(url + 'club/#programs');
  const programs = page.locator('#programs [data-catalog-card]');
  assert.equal(await programs.count(), 3);
  const card = programs.nth(1);
  const programName = await card.getByRole('heading').innerText();
  assert.equal(await card.locator('.club-application-status').count(), 0);
  const application = card.getByRole('link', { name: 'Заполнить анкету по программе ' + programName });
  await application.evaluate(async link => {
    await document.fonts.ready;
    link.scrollIntoView({ block: 'center', behavior: 'instant' });
    // The browser can still scroll the link while preparing a pointer click.
    link.addEventListener('click', () => {
      sessionStorage.setItem('test-club-link-position', JSON.stringify({ href: link.href, top: link.getBoundingClientRect().top }));
    }, { once: true });
  });
  await application.click();
  await page.waitForURL(url + 'member/?offer=patron');
  const position = await page.evaluate(() => {
    const position = sessionStorage.getItem('test-club-link-position');
    sessionStorage.removeItem('test-club-link-position');
    return JSON.parse(position);
  });
  assert.ok(position, 'Measure the position at the actual click on the application link');
  assert.equal(await page.locator('.home-masthead').count(), 1);
  const form = page.locator('#member-form');
  const selected = form.getByRole('radio', { name: programName, exact: true });
  assert.ok(await selected.isChecked(), 'The selected club program must follow the visitor into the form');
  const intro = await page.locator('#member-intro').innerText();
  assert.match(intro.replace(/\s+/g, ' '), /укажите, как с вами связаться/);
  assert.equal(await form.locator('.membership-optional-group [name]:visible').count(), 4);
  await checkMembershipForm(page, 'member');
  await page.goBack();
  await card.waitFor();
  assert.equal(new URL(page.url()).hash, '#programs');
  await page.waitForFunction(({ href, top }) => document.activeElement?.href === href &&
    Math.abs(document.activeElement.getBoundingClientRect().top - top) <= 2 && history.scrollRestoration === 'auto', position);
  await page.goto(url + 'a-friend/');
  assert.equal(await page.locator('#friend-availability').count(), 0);
  assert.equal(await page.locator('#friend-form-heading').innerText(), 'Оформление подписки');
  await checkMembershipForm(page, 'friend');
}

async function checkMembershipForm(page, kind) {
  const form = page.locator('#' + kind + '-form');
  const email = form.locator('input[type="email"]');
  const name = form.locator('input[name="name"]');
  const submit = form.locator('button[type="submit"]');
  const settings = membershipSettings(kind);
  const policy = form.locator('.membership-policy a');
  const footerPolicy = page.locator('.footer-legal a[href$="/politic_a-com/"]');
  assert.ok(await footerPolicy.isVisible());
  assert.equal(await footerPolicy.getAttribute('href'), base + 'politic_a-com/');
  if (kind === 'member') {
    assert.ok(await form.locator('fieldset:first-child + .membership-field [name="name"]').isVisible(),
      'The name field must immediately follow the club program choice');
  }
  if (!settings) {
    assert.equal(await policy.count(), 0);
    assert.equal(await form.locator('.membership-status').count(), 0);
  } else {
    assert.ok(await policy.isVisible());
    assert.equal(await policy.getAttribute('href'), await footerPolicy.getAttribute('href'));
    assert.ok(await policy.evaluate((link, nextField) =>
      link.compareDocumentPosition(link.closest('form').elements.namedItem(nextField)) & Node.DOCUMENT_POSITION_FOLLOWING,
      kind === 'member' ? 'consent' : 'name'));
  }
  await name.fill('Тестовый читатель');
  await email.fill('reader');
  await email.press('Tab');
  assert.equal(await email.getAttribute('aria-invalid'), 'true');
  assert.ok(await form.locator('[data-field-error="email"]').isVisible());
  await email.fill('reader@example.invalid');
  assert.equal(await email.getAttribute('aria-invalid'), null);
  assert.equal(await name.inputValue(), 'Тестовый читатель');
  if (settings) {
    assert.equal(await form.getAttribute('method'), 'post');
    assert.equal(await form.getAttribute('action'), settings.action.href);
    const consent = form.locator('[name="consent"]');
    assert.equal(await consent.isChecked(), false);
    await submit.click();
    assert.equal(await consent.getAttribute('aria-invalid'), 'true');
  } else {
    assert.equal(await form.getAttribute('method'), 'dialog');
    assert.equal(await form.getAttribute('action'), null);
    assert.ok(await submit.isDisabled());
    const address = page.url();
    const posted = [];
    const watch = request => { if (request.method() === 'POST') posted.push(request.url()); };
    page.on('request', watch);
    await email.press('Enter');
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    page.off('request', watch);
    assert.deepEqual(posted, [], 'An unconnected membership form must never send a visitor’s information');
    assert.equal(page.url(), address);
  }
}

async function checkConsentReturn(page) {
  await page.goto(url + 'a_pass/');
  const form = page.locator('form[data-service-form="a-pass"]');
  const name = form.locator('input[name="name"]');
  await name.fill('Тестовый посетитель');
  const documentLink = form.locator('a[href$="/agreement2/"]');
  const checkbox = documentLink.locator('xpath=ancestor::label').getByRole('checkbox');
  const [tab] = await Promise.all([page.waitForEvent('popup'), documentLink.click()]);
  await tab.getByRole('heading', {level: 1, name: /согласие/i}).waitFor();
  await tab.close();
  assert.equal(await name.inputValue(), 'Тестовый посетитель');
  assert.equal(await checkbox.isChecked(), false, 'Reading a document must not give consent');
}

async function checkSkipLink(page, anchor, nextTab = 'Tab') {
  await page.locator('.skip-content').press('Enter');
  assert.equal(page.url(), url + '#' + anchor, 'Skipping the header must preserve the selected view');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'site-content');
  await page.keyboard.press(nextTab);
  const section = page.locator('[data-home-section][id="' + anchor + '"]');
  assert.ok(await section.evaluate(el => el.contains(document.activeElement)),
    'Reading must continue inside the original section');
}

async function checkHomeRoutes(page, mobile) {
  const section = name => page.locator('[data-home-section][id="' + name + '"]');
  const headingStyle = selector => page.locator(selector).evaluate(element => {
    const {fontFamily, fontSize, fontWeight, lineHeight} = getComputedStyle(element);
    return {fontFamily, fontSize, fontWeight, lineHeight};
  });
  await page.goto(url + '#visit');
  assert.equal(await page.title(), 'Дома и адреса — A–House');
  const places = await section('visit').locator('.home-places > article').evaluateAll(async houses => {
    await document.fonts.ready;
    return houses.map(house => {
      const {top, bottom, left, width} = house.getBoundingClientRect();
      const links = house.querySelector('.home-links').getBoundingClientRect();
      const photo = house.querySelector('.home-place-media').getBoundingClientRect();
      const events = house.querySelector('[data-venue-program]')?.getBoundingClientRect();
      const story = house.querySelector('.project-examples')?.getBoundingClientRect();
      return {
        top, bottom, left, width, linksEnd: links.bottom, photoStart: photo.top, photoEnd: photo.bottom,
        eventsStart: events?.top, eventsEnd: events?.bottom, storyStart: story?.top, storyEnd: story?.bottom
      };
    });
  });
  assert.equal(places.length, 3);
  assert.ok(places.every(({linksEnd, photoStart}) => linksEnd <= photoStart),
    'Every house introduces the place before showing its photo');
  const [house, entrepreneurHouse, firstHouse] = places;
  const gaps = mobile
    ? [house, entrepreneurHouse].flatMap(({photoEnd, eventsStart, eventsEnd, storyStart}) =>
      [eventsStart - photoEnd, storyStart - eventsEnd])
    : [house.eventsStart - Math.max(house.photoEnd, entrepreneurHouse.photoEnd),
      house.storyStart - Math.max(house.eventsEnd, entrepreneurHouse.eventsEnd)];
  assert.ok(Math.min(...gaps) > 0 && Math.max(...gaps) - Math.min(...gaps) < 1,
    'The photo, programme and story have consistent spacing in either reading order');
  assert.ok(firstHouse.top - Math.max(house.storyEnd, entrepreneurHouse.storyEnd) > Math.max(...gaps),
    'The next card is separated by more space than the materials within a card');
  assert.equal(firstHouse.eventsStart, undefined, 'The first house has no upcoming programme');
  if (!mobile) {
    assert.ok(house.left < entrepreneurHouse.left && Math.abs(house.photoStart - entrepreneurHouse.photoStart) < 1,
      'The two current houses sit side by side with their photos aligned');
    assert.ok(Math.abs(house.eventsStart - entrepreneurHouse.eventsStart) < 1 &&
      Math.abs(house.storyStart - entrepreneurHouse.storyStart) < 1,
      'The two programmes and the two stories start on shared rows despite different captions and event counts');
    assert.ok(firstHouse.top > Math.max(house.bottom, entrepreneurHouse.bottom) &&
      Math.abs(firstHouse.left - house.left) < 1 && Math.abs(firstHouse.width - house.width) < 1,
      'The first house occupies the left column on the next row');
  }
  const galleries = section('visit').locator('[data-gallery-playback]');
  assert.equal(await galleries.count(), 2);
  for (const gallery of await galleries.all()) {
    const track = gallery.locator('.archive-gallery-track');
    const total = await track.getByRole('img').count();
    const status = gallery.getByRole('status');
    const picker = gallery.getByRole('slider', {name:'Выбрать фото'});
    const play = gallery.getByRole('button', {name:'Запустить автоперелистывание'});
    const controlsSize = () => gallery.locator('.archive-gallery-controls').evaluate(el => {
      const {x, width} = el.getBoundingClientRect();
      return [x, width];
    });
    assert.ok(total > 2);
    await track.press('Home');
    assert.ok(await play.isVisible());
    const first = await controlsSize();
    const reel = gallery.locator('.archive-gallery-window');
    const {width, height} = await reel.boundingBox();
    const step = (await picker.boundingBox()).width / total;
    await reel[mobile ? 'tap' : 'click']({position:{x:width / 2 + step, y:height / 2}});
    await status.filter({hasText: '2 из ' + total}).waitFor();
    await track.press('End');
    await status.filter({hasText: total + ' из ' + total}).waitFor();
    assert.deepEqual(await controlsSize(), first, 'The gallery controls keep their position on two-digit frames');
    await track.press('Home');
    await status.filter({hasText: '1 из ' + total}).waitFor();
  }
  const visitHeadingStyle = await headingStyle('#visit-heading');
  await checkSkipLink(page, 'visit');
  await checkReadingReturn(page, mobile);
  await checkEditorialGrouping(page);
  await page.goto(url);
  assert.equal(await section('visit').locator('[data-venue-program]:visible').count(), 0,
    'The overview lists events in the programme section');
  assert.equal(await section('visit').locator('.home-places > article:visible').count(), 2,
    'The overview shows only the two current houses');
  const chapterStyle = await headingStyle('#home-friend-title');
  const aboutProject = page.locator('.home-introduction').getByRole('link', { name: 'Об A–House', exact: true });
  assert.ok(await aboutProject.isVisible(), 'The homepage introduction links directly to the project');
  if (mobile) await aboutProject.tap();
  else await aboutProject.press('Enter');
  await page.waitForURL(url + 'about/');
  await page.getByRole('heading', { level: 1, name: 'Об A–House', exact: true }).waitFor();
  await page.goBack();
  await page.waitForURL(url);
  const chapterTitles = page.locator('#overview > section > .home-section-head > h2:visible');
  for (const title of await chapterTitles.all()) {
    assert.deepEqual(await headingStyle('#' + await title.getAttribute('id')), chapterStyle,
      'All title-level sections in the overview must use the same h2 style');
  }
  if (!mobile) {
    assert.ok(parseFloat(visitHeadingStyle.fontSize) > parseFloat(chapterStyle.fontSize),
      'A standalone section title has a larger desktop scale than its overview heading');
  }
  const menu = page.locator('.site-menu-toggle');
  const mainNavigation = page.locator(mobile ? '#site-navigation' : '.site-main-navigation');
  const calendarLink = mainNavigation.locator('a[href$="/calendar/"]');
  const publisherPath = new URL('press/', url).pathname;
  const publisherLink = mainNavigation.locator('a[href="' + publisherPath + '"]');
  const media = page.locator('#media');
  assert.equal(await section('program').isVisible(), true);
  assert.equal(await media.isVisible(), true);
  assert.equal(await section('club').isVisible(), false, 'The overview must keep club details in their own view');
  assert.equal(await publisherLink.count(), 1);
  assert.equal(await page.locator('#site-navigation a[href^="' + publisherPath + '"]').count(), 1);
  assert.equal((await publisherLink.textContent()).trim().replaceAll('\u00ad', ''), 'Издательство');
  assert.equal(await page.locator('#site-navigation a[href="#media"]').count(), 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const printArchive = media.getByRole('link', {name:'Архив печатных номеров', exact:true});
  assert.ok(await printArchive.evaluate(link =>
    link.closest('nav')?.previousElementSibling?.id === 'collection-editions'),
    'The publishing catalogue links belong to the A–Press heading');
  if (mobile) await printArchive.tap();
  else await printArchive.press('Enter');
  await page.waitForURL(url + 'press/#print-archive');
  assert.ok(await page.locator('#print-archive .press-file').first().isVisible());
  if (!mobile) {
    const current = page.locator('.site-main-navigation a[aria-current]');
    await menu.press('Enter');
    assert.equal(await menu.getAttribute('aria-expanded'), 'true');
    assert.equal(await current.evaluate(link => getComputedStyle(link).textDecorationLine), 'underline');
    assert.equal(await menu.evaluate(toggle => getComputedStyle(toggle).textDecorationLine), 'none');
    await page.keyboard.press('Escape');
    assert.ok(await menu.evaluate(toggle => toggle.matches(':focus-visible') && getComputedStyle(toggle).outlineStyle !== 'none'),
      'Closing the map returns visible keyboard focus to the toggle');
  }
  await page.goBack();
  assert.equal(await page.locator('#t-header a[href="' + new URL('archive/', url).pathname +
    '"], #t-footer a[href="' + new URL('archive/', url).pathname + '"]').count(), 0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  assert.ok(await menu.isVisible());
  assert.equal(await publisherLink.isVisible(), !mobile, 'The main sections are visible on wide screens');
  const indexLink = page.locator('.home-index-link');
  const indexClosed = await indexLink.boundingBox();
  const menuLabel = menu.getByText('Все меню', {exact: true});
  const menuLabelClosed = await menuLabel.boundingBox();
  const indicator = menu.locator('.site-map-indicator');
  const indicatorClosed = await indicator.boundingBox();
  const indexRoutes = page.locator('#site-navigation');
  const secondary = page.locator('#site-navigation .menu-secondary a:visible');
  assert.ok(indexClosed && await indexLink.getAttribute('href') === 'https://aindexproject.com/');
  assert.equal(await indexRoutes.isVisible(), false);
  if (!mobile) {
    const underline = control => control.evaluate(el => {
      const style = getComputedStyle(el);
      return [style.textDecorationLine, style.textDecorationThickness, style.textUnderlineOffset, style.transitionDuration];
    });
    await publisherLink.hover();
    const linkHover = await underline(publisherLink);
    assert.equal(linkHover[0], 'underline');
    await menu.hover();
    assert.deepEqual(await underline(menu), linkHover, 'The map uses the same hover as its neighbour in the header');
  }
  if (mobile) await menu.tap();
  else await menu.press('Enter');
  assert.equal(await menu.getAttribute('aria-expanded'), 'true');
  assert.ok(await menuLabel.isVisible() && await indicator.isVisible());
  assert.deepEqual(await menuLabel.boundingBox(), menuLabelClosed, 'Opening the menu keeps its visible name in place');
  assert.deepEqual(await indicator.boundingBox(), indicatorClosed, 'The close mark occupies the original disclosure indicator');
  assert.equal(await menuLabel.evaluate(label => getComputedStyle(label).textDecorationLine), 'none',
    'The expanded menu label relies on the close mark');
  assert.equal(await page.getByRole('button', {name:'Все меню', exact:true, expanded:true}).count(), 1);
  assert.equal(await secondary.count(), 5);
  assert.deepEqual(await indexLink.boundingBox(), indexClosed, 'Opening the menu leaves the header in place');
  assert.equal(await indexRoutes.locator('[data-site-theme]').count(), 0, 'Theme choices belong in the footer');
  assert.ok(await page.locator('#t-footer [data-site-theme]').isVisible());
  assert.equal(await indexRoutes.getByRole('heading', { name: 'Куда сходить?', includeHidden: true }).count(), 0);
  assert.equal(await indexRoutes.locator('[data-guide-event], [data-guide-events]').count(), 0,
    'The map links to the calendar without embedding a second event listing');
  const mapCalendar = indexRoutes.getByRole('link', { name: 'События', exact: true });
  assert.equal(await mapCalendar.getAttribute('href'), base + 'calendar/');
  assert.equal(await indexRoutes.locator('.site-index-navigation').isVisible(), !mobile);
  assert.equal(await indexRoutes.locator('.menu-visit a:visible').count(), mobile ? 0 : 2);
  const destinations = links => links.evaluateAll(anchors => anchors.map(link => link.getAttribute('href')));
  assert.deepEqual(await destinations(indexRoutes.locator('.menu-telegram a')),
    await destinations(page.locator('#t-footer .footer-channels a')));
  if (mobile) {
    const firstRoutes = await indexRoutes.evaluate(map => {
      const field = map.querySelector('input[type="search"]');
      const searchEnd = field.getBoundingClientRect().bottom;
      const mapEnd = map.getBoundingClientRect().bottom;
      return [...map.querySelectorAll('.site-menu-details .menu-sections a, .menu-secondary a[href$="/club/"], ' +
        '.menu-secondary a[href$="/partnership/"], .site-guide-index-links a')].map(link => {
        const { top, bottom, height } = link.getBoundingClientRect();
        return height >= 44 && top >= searchEnd && bottom <= mapEnd;
      });
    });
    assert.deepEqual(firstRoutes, Array(12).fill(true), 'Main sections, club, partnership and directory links fit in the first phone viewport');
    assert.equal(await indexRoutes.locator('summary:visible').count(), 0, 'The mobile map uses direct links');
  }
  const directoryLinks = [['Подобрать бюро', 'services/'], ['Подать заявку от бюро', 'submit-organisation/'],
    ['Поставщики', 'products/'], ['Вакансии', 'vacancies/']];
  const [findBureau, apply, suppliers, vacancies] = await indexRoutes.locator('.site-guide-index-links > li')
    .evaluateAll(links => links.map(link => {
      const {x, y} = link.getBoundingClientRect();
      return {x, y};
    }));
  assert.ok(findBureau.x === suppliers.x && apply.x === vacancies.x && findBureau.x < apply.x &&
    findBureau.y === apply.y && suppliers.y === vacancies.y && findBureau.y < suppliers.y,
    'The four A–Index actions use the same two-column order on the phone and desktop');
  const indexOverview = indexRoutes.getByRole('link', {name: 'О справочнике', exact: true});
  const overviewPath = new URL('a-index/', url).pathname;
  assert.equal(await indexRoutes.locator('a[href="' + overviewPath + '"]').count(), 1,
    'Both layouts use the same link to the A–Index introduction');
  assert.equal(await indexOverview.getAttribute('href'), overviewPath);
  if (!mobile) directoryLinks.push(['Интерьеры', 'services/interiors/'], ['Материалы', 'products/materialy/']);
  for (const [label, path] of directoryLinks) {
    const link = indexRoutes.getByRole('link', { name: label, exact: true });
    assert.ok(await link.isVisible(), 'The menu explains the A–Index destinations');
    assert.equal(await link.getAttribute('href'), 'https://aindexproject.com/' + path);
  }
  const primaryLabels = ['События', 'Медиа', 'Дома и адреса', 'Издательство', 'A–Fest'];
  const fullMenuLabels = [...primaryLabels, 'A–Forum'];
  const sectionsInOrder = await page.locator('#t-header .menu-sections').evaluateAll(lists =>
    lists.map(list => [...list.querySelectorAll('a')].map(link => link.textContent.trim().replaceAll('­', '').replace(/\s+/gu, ' '))));
  assert.deepEqual(sectionsInOrder, [[...primaryLabels, 'Клуб', 'Сотрудничество'],
    mobile ? fullMenuLabels : [...fullMenuLabels, 'Все проекты']]);
  assert.equal(await indexRoutes.getByRole('link', {name:'A–Fest', exact:true}).getAttribute('href'), base + 'a-fest/');
  assert.equal(await indexRoutes.getByRole('link', {name:'A–Forum', exact:true}).getAttribute('href'), base + 'a-forum/');
  await page.keyboard.press('Escape');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  assert.ok(await menu.evaluate(el => el === document.activeElement), 'Escape must return focus to the menu toggle');
  if (mobile) {
    await menu.focus();
    await page.keyboard.press('Enter');
    assert.ok(await page.locator('#site-content').evaluate(el => el.inert), 'The full-screen menu covers the page content');
    await page.keyboard.press('Escape');
    assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    assert.ok(await menu.evaluate(el => el === document.activeElement), 'Escape must return focus to the menu toggle');
    assert.equal(await page.locator('#site-content').evaluate(el => el.inert), false);
    await menu.press('Enter');
    await indexRoutes.locator('.menu-telegram a:visible').last().focus();
    await page.keyboard.press('Tab');
    assert.ok(await page.locator('#site-content').evaluate(el => el.contains(document.activeElement)),
      'Tab past the last map control must continue into the page');
  }
  if (mobile) await menu.tap();
  else await menu.press('Enter');
  if (mobile) await mapCalendar.tap();
  else await mapCalendar.press('Enter');
  await page.waitForURL(url + 'calendar/');
  await page.getByRole('heading', { level: 1, name: 'Календарь событий' }).waitFor();
  assert.equal(await menu.getAttribute('aria-expanded'), 'false', 'Choosing Events closes the site map');
  await page.goBack();
  await page.waitForFunction(() => {
    const active = document.activeElement;
    return active?.matches('.site-menu-toggle, #site-navigation a[href$="/calendar/"]');
  });
  if (mobile && await menu.getAttribute('aria-expanded') !== 'true') await menu.tap();
  await Promise.all([
    page.waitForURL(url + 'press/', { waitUntil: 'domcontentloaded' }),
    mobile ? publisherLink.tap() : publisherLink.press('Enter')
  ]);
  assert.equal(await publisherLink.getAttribute('aria-current'), 'page');
  await page.getByRole('heading', {level:1, name:/A–Press/}).waitFor();
  assert.deepEqual(await headingStyle('.press-inner h1'), visitHeadingStyle,
    'The publisher and home sections share the primary heading scale');
  await page.goto(url + '#media');
  await media.waitFor({ state: 'visible' });
  assert.equal(new URL(page.url()).hash, '#media');
  await page.waitForFunction(() => document.activeElement.id === 'media');
  assert.equal(await page.title(), 'A–House');
  assert.ok(await section('program').isVisible(), 'The old reading bookmark opens within the full homepage');
  assert.equal(await media.getByRole('heading', {name:'A–Index', exact:true}).count(), 0);
  const news = page.getByRole('article', {name:'A–News', exact:true});
  const newsLink = news.getByRole('link', { name: 'Все материалы A–News', exact: true });
  assert.equal(await newsLink.evaluate(link => link.href), url + 'news/');
  assert.ok(await newsLink.evaluate(link => link.closest('.home-links').previousElementSibling?.matches('.project-examples')),
    'The link to all publications belongs to the end of the homepage selection');
  await page.goto(url + '#a-news');
  const article = news.locator('.project-examples a').first();
  assert.ok(await article.isVisible(), 'The reading selection must open an individual editorial item');
  assert.equal(await article.evaluate(link => link.href), url + 'news/joser/');
  await page.goBack();
  await page.waitForURL(url + '#media');
  assert.equal(await media.locator('.print-issue, .press-book').count(), 0);
  await page.evaluate(() => { location.hash = 'publication-archive-design'; });
  await page.waitForURL(url + '#publication-archive-design');
  assert.ok(await section('program').isVisible(), 'The retired bookmark remains on the homepage');
  await page.goBack();
  await page.waitForURL(url + '#media');
  await page.waitForFunction(() => document.title === 'A–House');
  if (mobile) await menu.tap();
  await calendarLink.press('Enter');
  await page.waitForURL(url + 'calendar/');
  assert.deepEqual(await headingStyle('.calendar-opening h1'), visitHeadingStyle,
    'The calendar and home sections share the primary heading scale');
  assert.ok(await page.locator('#upcoming').isVisible() && await page.locator('#past').isVisible());
  await page.goBack();
  await media.waitFor({ state: 'visible' });
  assert.equal(new URL(page.url()).hash, '#media', 'Back must restore the reading bookmark');
  if (mobile) await menu.tap();
  else await menu.press('Enter');
  const friendLink = page.locator('#site-navigation').getByRole('link', {name: 'Подписка A–Friend', exact: true, includeHidden: true});
  assert.equal(await friendLink.evaluate(link => link.closest('li').previousElementSibling?.querySelector('a')?.href), url + 'club/');
  if (mobile) await friendLink.tap();
  else await friendLink.press('Enter');
  await page.waitForURL(url + 'a-friend/');
  await page.locator('#friend-form').waitFor();
  assert.equal(await friendLink.getAttribute('aria-current'), 'page');
  assert.equal(await page.locator('dialog[open]').count(), 0);
  for (const route of ['news/', 'a-fest/', 'club/', 'partnership/']) {
    await page.goto(url + route, { waitUntil: 'domcontentloaded' });
    assert.deepEqual(await headingStyle('main h1'), visitHeadingStyle,
      'The landing page shares the primary heading scale: ' + route);
    assert.equal(await page.locator('main > .project-context').count(), 0,
      'The main navigation already leads to this landing page: ' + route);
  }
  await page.goto(url + '#visit');
  await section('visit').waitFor({ state: 'visible' });
  const entrepreneur = section('visit').locator('.home-places > article').filter({
    has: page.getByRole('link', { name: 'О Доме предпринимателя', exact: true })
  });
  for (const external of [entrepreneur.locator('.home-address a'), entrepreneur.getByRole('link', {name: 'Расписание встреч', exact: true})]) {
    assert.equal(await external.locator('.external-link-mark').count(), 1);
  }
  for (const label of ['О Доме предпринимателя', 'Амбассадоры']) {
    assert.equal(await entrepreneur.getByRole('link', {name: label, exact: true}).locator('.external-link-mark').count(), 0);
  }
  const housesCurrent = page.locator('#site-navigation a[aria-current="location"][href$="#visit"]');
  await entrepreneur.getByRole('link', {name: 'О Доме предпринимателя', exact: true}).click();
  await page.waitForURL(url + 'dompredprinimatelya/');
  assert.equal(await housesCurrent.count(), 1);
  await page.goBack();
  await page.waitForURL(url + '#visit');
  await section('visit').locator('a[href$="/residents/"]').first().click();
  await page.waitForURL(url + 'residents/');
  assert.equal(await housesCurrent.count(), 1);
}

async function checkJournalAndSearch(page, mobile) {
  const activate = link => mobile ? link.tap() : link.press('Enter');
  const header = page.locator('#t-header');
  await page.goto(url);
  if (!mobile) {
    const viewport = page.viewportSize();
    const primary = header.locator('.site-main-navigation');
    await page.setViewportSize({ ...viewport, width: 980 });
    await primary.waitFor({ state: 'hidden' });
    await page.setViewportSize(viewport);
    await primary.waitFor();
  }
  const journal = header.getByRole('link', { name: 'Медиа', exact: true });
  if (mobile) await header.getByRole('button', { name: 'Все меню', exact: true }).tap();
  await activate(journal);
  await page.waitForURL(url + 'news/');
  await page.getByRole('heading', { level: 1, name: 'A–News' }).waitFor();
  assert.equal(await header.locator('.site-main-navigation a[href="' + base + 'news/"]').getAttribute('aria-current'), 'page');
  const latest = page.getByRole('region', { name: 'Последние публикации', exact: true });
  await latest.waitFor();
  const orderedStories = journalStories.slice(1).sort((left, right) =>
    (right.date + (right.time ?? '')).localeCompare(left.date + (left.time ?? '')));
  const expectedLatest = orderedStories.slice(0, 3);
  assert.deepEqual(await latest.locator('li').evaluateAll(items => items.map(item =>
    [item.querySelector('a').href, item.querySelector('time').dateTime])),
  expectedLatest.map(story => [url + 'news/' + story.slug + '/', story.date]));
  const publicationLinks = await page.locator('.journal-page :is(.journal-lead, .journal-latest, .journal-stories) a')
    .evaluateAll(links => links.map(link => link.href));
  const publicationCount = Math.min(24, journalStories.length);
  assert.ok(publicationLinks.every(href => href.startsWith(url + 'news/')), 'Every A–News listing links to its local article');
  assert.equal(new Set(publicationLinks).size, publicationCount, 'Every listed publication appears once on the journal homepage');
  assert.equal(publicationLinks.length, publicationCount);
  const featureBox = await page.locator('.journal-lead').boundingBox();
  const masthead = page.locator('.journal-masthead');
  const mastheadX = (await masthead.boundingBox()).x;
  const latestBox = await latest.boundingBox();
  assert.ok(mobile ? latestBox.y > featureBox.y + featureBox.height && Math.abs(latestBox.x - featureBox.x) < 1
    : latestBox.x > featureBox.x + featureBox.width && Math.abs(latestBox.y - featureBox.y) < 1,
  'The latest items appear below the feature on a phone and alongside it on a wide screen');
  const spacing = await page.locator('.journal-stories').evaluate(list => {
    const [opening, following, nextRow] = list.querySelectorAll('.journal-card');
    const next = opening.offsetTop === following.offsetTop ? nextRow : following;
    const rect = (story, selector) => story.querySelector(selector).getBoundingClientRect();
    const photo = rect(opening, 'img');
    const credit = rect(opening, 'figcaption');
    const title = rect(opening, 'h3');
    const summary = rect(opening, '.journal-summary');
    const date = rect(opening, 'time');
    return [credit.top - photo.bottom, title.top - credit.bottom, summary.top - title.bottom,
      rect(next, 'img').top - rect(opening, '.home-meta').bottom, title.top - photo.bottom, date.top > summary.bottom];
  });
  assert.ok(spacing[0] < spacing[1] && spacing[2] > 0 && spacing[3] > spacing[4] && spacing[5],
    'The photo and its credit, the editorial copy and the next story retain distinct spacing');

  const rubrics = page.getByRole('navigation', { name: 'Разделы A–News' });
  const rubricToggle = page.getByRole('button', { name: /^Рубрики / });
  const openRubrics = async () => {
    if (mobile && await rubricToggle.getAttribute('aria-expanded') === 'false') await activate(rubricToggle);
  };
  await page.evaluate(() => window.scrollTo({ top: 850, behavior: 'instant' }));
  const toolbar = mobile ? rubricToggle : page.locator('.journal-toolbar');
  await page.waitForFunction(isMobile => {
    const toolbar = document.querySelector(isMobile ? '.journal-control-toggle' : '.journal-toolbar');
    const header = document.querySelector('#t-header');
    return Math.abs(toolbar.getBoundingClientRect().top - header.getBoundingClientRect().bottom) < 2;
  }, mobile);
  assert.ok((await toolbar.boundingBox()).height >= 44, 'The pinned journal controls have a usable hit area');
  await openRubrics();
  await activate(rubrics.getByRole('link', { name: 'Архитектура', exact: true }));
  await page.waitForURL(url + 'news/rubrics/architecture/');
  const interiors = page.locator('.journal-filters a[href$="/news/rubrics/architecture/interiors/"]');
  await openRubrics();
  await activate(interiors);
  const interiorsURL = url + 'news/rubrics/architecture/interiors/';
  await page.waitForURL(interiorsURL);
  assert.equal(await interiors.getAttribute('aria-current'), 'page');
  if (mobile) {
    assert.match(await rubricToggle.innerText(), /Архитектура\s+·\s+Интерьеры/u);
    await page.goBack();
    await page.waitForURL(url + 'news/rubrics/architecture/');
    await page.waitForFunction(() => document.activeElement.matches('.journal-filters a[href$="/architecture/interiors/"]'));
    assert.equal(await rubricToggle.getAttribute('aria-expanded'), 'true');
    await page.goForward();
    await page.waitForURL(interiorsURL);
  }
  const interiorStories = page.locator('.journal-stories h3 a');
  assert.ok((await interiorStories.evaluateAll(links => links.map(link => link.href))).includes(url + 'news/it-office-1904/'));
  assert.equal(await interiorStories.filter({ hasText: 'Гуггенхайма' }).count(), 0);
  const interiorStory = interiorStories.nth(1);
  await interiorStory.scrollIntoViewIfNeeded();
  const returnTop = (await interiorStory.boundingBox()).y;
  const interiorStoryURL = await interiorStory.evaluate(link => link.href);
  await activate(interiorStory);
  await page.waitForURL(interiorStoryURL);
  await page.goBack();
  assert.equal(page.url(), interiorsURL);
  assert.equal(await interiors.getAttribute('aria-current'), 'page');
  await page.waitForFunction(top => {
    const link = document.querySelectorAll('.journal-stories h3 a')[1];
    return link === document.activeElement && Math.abs(link.getBoundingClientRect().top - top) <= 3;
  }, returnTop);

  await openRubrics();
  await activate(rubrics.getByRole('link', { name: 'Все материалы', exact: true }));
  await page.waitForURL(url + 'news/');
  await openRubrics();
  await activate(page.getByRole('link', { name: 'По дате', exact: true }));
  await page.waitForURL(url + 'news/chronology/');
  assert.ok(Math.abs((await masthead.boundingBox()).x - mastheadX) < 1);
  const chronologicalDates = await page.locator('.journal-chronology time').evaluateAll(items => items.map(item => item.dateTime));
  assert.deepEqual(chronologicalDates, [...chronologicalDates].sort().reverse());
  assert.equal(chronologicalDates.length, publicationCount);
  assert.ok(await page.locator('.journal-chronology h3 a').evaluateAll(links => links.every(link =>
    link.origin === location.origin && getComputedStyle(link).textDecorationLine === 'none')));
  await openRubrics();
  await activate(page.getByRole('link', { name: 'Подборка', exact: true }));
  await latest.waitFor();

  const earlierStory = orderedStories.slice(expectedLatest.length).find(story => story.slug);
  await activate(page.locator('.journal-stories').getByRole('link', {name: earlierStory.title, exact: true}));
  await page.waitForURL(url + 'news/' + earlierStory.slug + '/');
  await page.goBack();
  await latest.getByRole('link').first().waitFor();
  const coverPhoto = page.locator('.journal-lead img');
  await coverPhoto.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await coverPhoto.boundingBox();
  if (mobile) await page.touchscreen.tap(x + width / 2, y + height / 2);
  else await page.mouse.click(x + width / 2, y + height / 2);
  await page.waitForURL(url + 'news/bilbao/');
  const articleBody = page.locator('.journal-reader > article[aria-labelledby="journal-article-title"] > .publication-body');
  assert.equal(await articleBody.locator('img').count(), 15);
  assert.equal(await articleBody.locator('h2').count(), 3);
  const firstFigure = articleBody.locator(':scope > .journal-standfirst + figure');
  assert.equal(await firstFigure.locator('img').getAttribute('src'), base + 'media/news/articles/bilbao-cover.jpg');
  const theater = articleBody.locator(':scope > .journal-figure-pair');
  assert.equal(await theater.locator('img').count(), 2);
  assert.match(await theater.locator('figcaption').innerText(), /Театра Олега Табакова/u);
  assert.match(await theater.evaluate(figure => figure.previousElementSibling.textContent), /Architecture MasterPrize/u);
  const opening = await page.locator('.journal-reader').evaluate((reader, isMobile) => {
    const heading = reader.querySelector('h1');
    const date = reader.querySelector('.journal-article-date');
    const body = reader.querySelector('.publication-body');
    const lead = body.firstElementChild;
    const [left, right] = body.querySelectorAll(':scope > .journal-gallery img');
    const firstCaption = body.querySelector('figcaption');
    const copyEdge = lead.getBoundingClientRect().left;
    return {
      leadSize: getComputedStyle(lead).fontSize,
      textSize: getComputedStyle(body).fontSize,
      bodyFont: getComputedStyle(body).fontFamily,
      titleCase: getComputedStyle(heading).textTransform,
      captionAlignment: getComputedStyle(firstCaption).textAlign,
      order: Boolean(heading.compareDocumentPosition(date) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        Boolean(date.compareDocumentPosition(lead) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        lead.matches('p.journal-standfirst'),
      titleAlignment: getComputedStyle(heading).textAlign,
      titleLeading: parseFloat(getComputedStyle(heading).lineHeight) / parseFloat(getComputedStyle(heading).fontSize),
      followsCopyEdge: [
        heading,
        reader.querySelector('.publication-meta a'),
        date.querySelector('time'),
        body.querySelector('.journal-quote blockquote'),
        body.querySelector('.journal-quote-source'),
        reader.querySelector('.journal-attribution span'),
        reader.querySelector('.journal-article-topics a'),
        reader.querySelector('.journal-all a')
      ].every(element => Math.abs(element.getBoundingClientRect().left - copyEdge) < 1),
      captionEdge: firstCaption.getBoundingClientRect().left + parseFloat(getComputedStyle(firstCaption).paddingLeft),
      copyEdge,
      noCoverBeforeLead: !reader.querySelector('article > figure'),
      bodyWidth: lead.clientWidth,
      mediaWidth: lead.nextElementSibling.querySelector('img').clientWidth,
      sideBySide: Math.abs(left.getBoundingClientRect().top - right.getBoundingClientRect().top) < 1,
      creditAfterBody: body.nextElementSibling?.matches('.journal-attribution')
    };
  }, mobile);
  assert.ok(opening.order && opening.noCoverBeforeLead && opening.creditAfterBody);
  assert.equal(opening.titleAlignment, 'start');
  assert.ok(Math.abs(opening.titleLeading - 1.02) < .001);
  assert.ok(opening.followsCopyEdge, 'Article text and supporting information share a left edge');
  if (mobile) assert.ok(Math.abs(opening.captionEdge - opening.copyEdge) < 1);
  assert.ok(opening.mediaWidth > opening.bodyWidth);
  assert.ok(/^"?Apercu Pro\b/.test(opening.bodyFont) && parseFloat(opening.leadSize) > parseFloat(opening.textSize));
  assert.deepEqual([opening.titleCase, opening.captionAlignment], ['none', 'start']);
  const firstQuote = articleBody.locator('.journal-quote blockquote').first();
  assert.match(await firstQuote.innerText(), /„чистым“.*„хвост“/su);
  assert.ok(await firstQuote.evaluate(quote => {
    const style = getComputedStyle(quote);
    return style.fontFamily.includes('Times New Roman Cyr Condensed') && style.fontStyle === 'normal' &&
      style.borderInlineStartWidth === '0px' && quote.nextElementSibling.matches('.journal-quote-source');
  }));
  const articleDate = page.locator('.publication-heading .journal-article-date');
  assert.match(await articleDate.innerText(), /27\s+ноября\s+2026/u);
  assert.match(await articleDate.innerText(), /\d+\sмин чтения/u);
  assert.equal(await articleDate.locator('time').getAttribute('datetime'), '2026-11-27T12:05');
  await articleBody.evaluate(body => window.scrollBy(0, body.getBoundingClientRect().top + body.offsetHeight / 2));
  await page.waitForFunction(() => {
    const [current, next] = document.querySelectorAll('.journal-progress');
    return current.value > 0 && current.value < 100 && next.value === 0;
  });
  assert.equal(await page.getByRole('link', { name: '#Большая архитектура', exact: true }).getAttribute('href'),
    base + 'news/rubrics/architecture/buildings/');
  assert.equal(opening.sideBySide, !mobile, 'Photographs in a pair stack on a phone and share a row on a wide screen');

  const related = page.locator('.journal-related');
  assert.equal(await related.evaluate(article => article.nextElementSibling?.querySelector('a')?.href), url + 'news/',
    'Reading the full continuation offers a return to the journal at the end');
  const nextBody = related.locator(':scope > .publication-body');
  const nextLink = related.locator('h2 > a');
  assert.equal(await related.count(), 1, 'There is one continuation in the reading flow');
  assert.ok(await related.getByText('Дальше по теме', { exact: true }).isVisible());
  assert.equal(await related.locator(':scope > details').count(), 0);
  assert.ok((await related.locator('.journal-connection').innerText()).includes('Саша Ким'));
  assert.equal(await nextLink.evaluate(link => link.href), url + 'news/ges-2/');
  assert.ok(await related.evaluate(article => {
    const exit = article.previousElementSibling;
    return exit.matches('.journal-all') && article.getBoundingClientRect().top > exit.getBoundingClientRect().bottom;
  }), 'The journal exit and a visible gap precede the next article');
  const nextOpening = await nextBody.locator('.journal-standfirst').textContent();
  assert.ok(await nextBody.isVisible());
  const nextPhotos = nextBody.locator('img');
  assert.equal(await nextPhotos.count(), 22, 'The continuation includes the complete GES-2 photo essay');
  assert.ok(await nextBody.locator('h3').count() > 0, 'Subheads follow the heading level of the second article');
  const historyLength = await page.evaluate(() => history.length);
  await nextPhotos.first().scrollIntoViewIfNeeded();
  assert.ok(await nextPhotos.first().isVisible(), 'The scroll reaches the next article without activation');
  assert.equal(page.url(), url + 'news/bilbao/');
  assert.equal(await page.evaluate(() => history.length), historyLength);
  await nextLink.evaluate(link => link.scrollIntoView({ block: 'center', behavior: 'instant' }));
  let nextLinkTop = (await nextLink.boundingBox()).y;
  await activate(nextLink);
  await page.waitForURL(url + 'news/ges-2/');
  assert.equal(await articleBody.locator('.journal-standfirst').first().textContent(), nextOpening);
  assert.equal(await articleBody.locator('figure img').count(), 22);
  assert.equal(await articleBody.locator('figure img[alt=""]').count(), 0, 'The photo essay conveys the scene as well as the caption');
  const portrait = articleBody.locator('.journal-portrait img');
  const portraitShape = await portrait.evaluate(image => {
    const box = image.getBoundingClientRect();
    const caption = image.closest('figure').querySelector('figcaption');
    const copy = image.closest('.publication-body').querySelector('.journal-standfirst').getBoundingClientRect();
    return {
      radius: getComputedStyle(image).borderTopLeftRadius,
      size: [Math.round(box.width), Math.round(box.height)],
      expectedSize: Math.min(217, Math.round(copy.width / 2)),
      aligned: [box.left, caption.getBoundingClientRect().left].every(x => Math.abs(x - copy.left) < 1)
    };
  });
  assert.equal(portraitShape.radius, '50%');
  assert.deepEqual(portraitShape.size, [portraitShape.expectedSize, portraitShape.expectedSize]);
  assert.ok(portraitShape.aligned, 'Portrait and caption are set into the text column');
  const captionLines = await articleBody.locator('.journal-portrait figcaption').evaluate(async caption => {
    await document.fonts.ready;
    const range = document.createRange();
    return [...caption.childNodes].filter(node => node.nodeType === Node.TEXT_NODE).map(node => {
      range.selectNodeContents(node);
      const lines = [...range.getClientRects()].filter(rect => rect.width > 0);
      return { text: node.textContent.trim(), count: lines.length, top: lines[0]?.top };
    });
  });
  assert.deepEqual(captionLines.map(({ text, count }) => [text, count]), [['Саша Ким', 1], ['архитектор экспозиции', 1]]);
  assert.ok(captionLines[0].top < captionLines[1].top, 'The role sits on its own line below the name');
  for (let revisit = 0; revisit < 2; revisit++) {
    await page.goBack();
    await page.waitForURL(url + 'news/bilbao/');
    await page.waitForFunction(top => {
      const link = document.querySelector('.journal-next h2 a');
      return link === document.activeElement && Math.abs(link.getBoundingClientRect().top - top) <= 3;
    }, nextLinkTop);
    assert.ok(await nextBody.isVisible(), 'The continuation is still in the page after Back');
    if (revisit === 0) {
      await page.evaluate(() => window.scrollBy({top: 80, behavior: 'instant'}));
      nextLinkTop = (await nextLink.boundingBox()).y;
      await page.waitForFunction(top => Math.abs(history.state?.visitorReturn?.top - top) <= 1, nextLinkTop);
    }
    await page.goForward();
    await page.waitForURL(url + 'news/ges-2/');
  }

  const from = page.url();
  const input = header.getByRole('search', { name: 'Поиск по сайту A–House' }).getByRole('searchbox', { name: 'Поиск по A–House' });
  const toggle = header.locator('.site-menu-toggle');
  const disclosure = header.locator('#site-navigation');
  const panel = disclosure.locator('.header-search-panel');
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.scrollTo({ top: 1420, behavior: 'instant' });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const readingPosition = () => header.evaluate(el => [scrollY, el.getBoundingClientRect().height]);
  const beforeSearch = await readingPosition();
  if (mobile) {
    const { x, y, width, height } = await toggle.boundingBox();
    await page.touchscreen.tap(x + width / 2, y + height / 2);
  } else {
    // Prepare keyboard focus without scrolling the document before activation.
    await toggle.evaluate(button => button.focus({ preventScroll: true }));
    await page.keyboard.press('Enter');
  }
  assert.deepEqual(await readingPosition(), beforeSearch, 'Opening search preserves the reading position and header height');
  assert.ok(await disclosure.locator('.site-menu-grid').isVisible(), 'The same panel shows routes before search');
  const bureauGuide = disclosure.getByRole('region', { name: 'A–Index', exact: true });
  assert.ok(await bureauGuide.getByRole('heading', { name: 'A–Index', exact: true, level: 2 }).isVisible());
  assert.ok(await bureauGuide.getByText('Справочник архитектурных бюро и поставщиков.', { exact: true }).isVisible());
  assert.equal(await bureauGuide.getByRole('link', { name: 'Подобрать бюро', exact: true }).getAttribute('href'),
    'https://aindexproject.com/services/');
  if (mobile) {
    assert.ok(await disclosure.evaluate(element => element === document.activeElement), 'Opening the panel does not start mobile text entry');
    await input.tap();
  }
  assert.ok(await input.evaluate(field => field === document.activeElement));
  assert.deepEqual(await input.evaluate(async field => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const panel = getComputedStyle(field.closest('#site-navigation'));
    const inputStyle = getComputedStyle(field);
    const submit = field.form.querySelector('button');
    return [field.placeholder.trim(), field.value,
      inputStyle.borderBlockStartWidth, inputStyle.borderBlockEndWidth,
      inputStyle.boxShadow !== 'none', inputStyle.caretColor === inputStyle.color,
      field.getBoundingClientRect().right < submit.getBoundingClientRect().left, panel.borderBlockEndWidth];
  }), ['Поиск по\u00a0A–House', '', '0px', '1px', true, true, true, '0px'],
  'The underline belongs to the focused search input');
  const first = panel.locator('.search-results h2 a').first();
  const index = panel.getByRole('link', { name: 'Искать тот же запрос в A–Index' });
  for (const [query, destination] of [
    ['Найти бюро для проекта', 'https://aindexproject.com/services/architecture/'],
    ['Подать заявку от бюро', 'https://aindexproject.com/submit-organisation/'],
    ['Об A–Index', url + 'a-index/'],
    ['Разместить вакансию', 'https://aindexproject.com/subscription/'],
    ['Сергей Чобан', url + 'a-forum/'],
    ['Новые статьи A–News', url + 'news/'],
    ['Выставки и встречи', url + 'calendar/'],
    ['Как вступить в клуб', url + 'club/#programs'],
    ['Аренда пространств', url + 'rent/']
  ]) {
    await input.fill(query);
    await input.press('Enter');
    await first.waitFor();
    assert.equal(page.url(), from);
    assert.equal(await input.inputValue(), query);
    assert.equal(await first.evaluate(link => link.href), destination);
    assert.equal(await first.locator('.external-link-mark').count(), Number(new URL(destination).origin !== new URL(url).origin));
    assert.equal(await index.isVisible(), false);
  }
  for (const [query, destination] of [
    ['как стать членом клуба', 'club/#programs'],
    ['Клубная карта', 'club/#programs'],
    ['Аренда зала', 'rent/'],
    ['Часы Finch', '#visit'],
    ['Бадаевский', 'news/badaevsky-design/']
  ]) {
    await input.fill(query);
    await input.press('Enter');
    await first.waitFor();
    assert.equal(await first.evaluate(link => link.href), url + destination);
    assert.equal(await index.isVisible(), false);
  }
  for (const [query, year] of [['A–Fest 2024', '2024'], ['Архитектура 2.0', '2026']]) {
    await input.fill(query);
    await input.press('Enter');
    await first.waitFor();
    assert.equal(await first.getAttribute('href'), base + 'a-fest/' + year + '/');
    assert.equal(await panel.locator('.search-results a[href$="/calendar/a-fest-' + year + '/"]').count(), 0);
  }
  await input.fill('Книга Архитектура 2.0');
  await input.press('Enter');
  await first.waitFor();
  assert.equal(await first.getAttribute('href'), base + 'press/books/architecture-2-0/');
  await input.fill('Новое');
  await input.press('Enter');
  await first.waitFor();
  assert.equal(await first.evaluate(link => link.href), 'https://aindexproject.com/organisations/novoe/');
  assert.ok(await panel.locator('.search-results a[href$="/news/vyksa-residency/"]').isVisible());
  await index.waitFor();
  assert.equal(new URL(await index.getAttribute('href')).searchParams.get('s'), 'Новое');

  await input.fill('Поставщик мебели');
  await input.press('Enter');
  await first.waitFor();
  assert.equal(await first.evaluate(link => link.href), 'https://aindexproject.com/products/');

  await input.fill('Есть ли парковка');
  await input.press('Enter');
  await panel.getByText(/^На A–House ничего не найдено/).waitFor();
  assert.equal(await index.isVisible(), false);

  await input.fill('figura A');
  await activate(header.getByRole('button', { name: 'Найти', exact: true }));
  await index.waitFor();
  assert.equal(await first.evaluate(link => link.href), 'https://aindexproject.com/organisations/figura-a/');
  assert.equal(new URL(await index.getAttribute('href')).searchParams.get('s'), 'figura A');

  await input.fill('Бильбао');
  await input.press('Enter');
  await first.waitFor();
  assert.equal(await first.evaluate(link => link.href), url + 'news/bilbao/');
  assert.equal(page.url(), from);
  const beforeResult = await readingPosition();
  await activate(first);
  await page.waitForURL(url + 'news/bilbao/');
  await page.goBack();
  await page.waitForURL(from);
  await first.waitFor();
  assert.equal(await input.inputValue(), 'Бильбао');
  await page.waitForFunction(() => document.activeElement?.matches('.header-search .search-results a'));
  await page.keyboard.press('Escape');
  await disclosure.waitFor({state: 'hidden'});
  assert.ok(await toggle.evaluate(control => control === document.activeElement));
  assert.deepEqual(await readingPosition(), beforeResult, 'Returning from a result and closing search restores the reading position');
  await activate(toggle);
  assert.ok(await disclosure.locator('.site-menu-grid').isVisible(), 'A fresh opening shows the sections again');
  assert.equal(await input.inputValue(), '');
  await page.keyboard.press('Escape');
  await page.goto(url);
  await activate(toggle);
  await activate(disclosure.locator('.menu-sections').getByRole('link', { name: 'Дома и адреса', exact: true }));
  await page.waitForURL(url + '#visit');
  assert.equal(await page.locator('#visit .home-map-link:visible').count(), 3, 'Each house card provides its map link');
  await page.goBack();
  await page.waitForURL(url);
  await page.waitForFunction(() => document.activeElement?.matches('#t-header .site-menu-toggle'));
  await activate(toggle);
  await input.fill('Часы Finch');
  await input.press('Enter');
  await activate(first);
  await page.waitForURL(url + '#visit');
  await page.goBack();
  await page.waitForFunction(() => document.activeElement?.matches('.header-search .search-results a'));
  const searchOnReturn = await input.evaluate(async field => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return [field.value, field.closest('#site-navigation').hidden];
  });
  assert.deepEqual(searchOnReturn, ['Часы Finch', false], 'Back from the home section keeps the original query and the site map open');
  await page.goto(url + 'search/?q=' + encodeURIComponent('Клубная карта'));
  await page.locator('.site-search .search-results a[href$="/club/#programs"]').waitFor();
}

let browser;
async function browserPage(options) {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(30_000);
  return page;
}

async function checkCaptionsAtLargeText(page) {
  await page.setViewportSize({ width: 790, height: 920 });
  for (const [route, heading] of [['rent/', '.rental-house-link h2'], ['news/', '.journal-stories h3']]) {
    await page.goto(url + route);
    await page.evaluate(async () => {
      document.documentElement.style.setProperty('font-size', '175%', 'important');
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const positions = await page.locator(heading).evaluateAll(items => items.map(item => item.getBoundingClientRect().top));
    assert.ok(positions.length >= 2 && positions.every((top, index) => index % 2 === 0 || Math.abs(top - positions[index - 1]) < 1),
      'Photo captions must not move one of the paired titles in ' + route);
  }
}

async function checkWebKit() {
  // In macOS WebKit, Option-Tab includes links in the default tab order.
  const nextTab = process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  const phone = await browserPage({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
  await checkPublicationEntry(phone, true);
  await checkJournalAndSearch(phone, true);
  await checkHomeProgramFeature(phone);
  await checkMobileExhibition(phone);
  await checkSectionHeadingScroll(phone, true);
  await phone.goto(url + '#visit');
  await checkSkipLink(phone, 'visit', nextTab);
  await checkArchivePeriod(phone);
  await checkRentalRequest(phone);
  await checkFeaturePages(phone, url, {mobile: true, nextTab});
  await phone.close();
  console.log('WebKit iPhone 13: exhibition, skip link, calendar and project pages.');

  const narrow = await browserPage({viewport: {width: 320, height: 844}});
  await checkEnlargedMenu(narrow);
  await narrow.close();

  const desktop = await browserPage({viewport: {width: 1511, height: 900}, reducedMotion: 'reduce'});
  await checkHomeNavigation(desktop);
  await checkSectionHeadingScroll(desktop, false);
  await checkFeaturePages(desktop, url, {mobile: false, nextTab});
  await checkHomeProgramFeature(desktop, false);
  await desktop.close();
  console.log('WebKit desktop: enlarged menu, project pages, keyboard controls and dialog focus.');
}

async function checkChrome(launchOptions) {
  const narrowPage = await browserPage({ viewport: { width: 320, height: 844 } });
  await checkEnlargedMenu(narrowPage);
  await narrowPage.close();
  const phone = await browserPage({ viewport: { width: 375, height: 560 }, isMobile: true, hasTouch: true });
  await checkMobileExhibition(phone);
  await phone.close();
  const motionPage = await browserPage({viewport: {width: 1440, height: 900}});
  await checkHomeNavigation(motionPage);
  await checkCaptionsAtLargeText(motionPage);
  await motionPage.close();
  for (const width of [390, 1511]) {
    // Each viewport loads the entire image-heavy site and navigates through its history.
    await browser.close();
    browser = await chromium.launch(launchOptions);
    const mobile = width === 390;
    const pageOptions = {
      viewport: { width, height: 844 }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1
    };
    const page = await browserPage(pageOptions);
    const requested = new Set();
    page.on('request', request => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) requested.clear();
      requested.add(request.url());
    });
    await checkMembershipLayout(page);
    await checkSharedPageLayout(page);
    await checkSectionHeadingScroll(page, mobile);
    await checkJournalAndSearch(page, mobile);
    await checkHomeRoutes(page, mobile);
    const link = page.getByRole('main').getByRole('heading', { name: /^Дом\s+A[–‑-]House$/i, level: 1 });
    const [gap] = await renderedWordGaps(link);
    assert.ok(gap > 1, 'Missing visible space in «Дом A–House» at ' + width + ' px');
    await checkHouseVisit(page);
    if (mobile) {
      requested.clear();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(url + 'press/');
      const cover = page.locator('.press-opening-image img');
      await cover.scrollIntoViewIfNeeded();
      await page.waitForFunction(image => image.complete && image.naturalWidth > 0, await cover.elementHandle());
      assert.match(await cover.evaluate(image => image.currentSrc), /\/stills\//, 'Reduced motion shows a still on the press cover');
      const photo = page.locator('#distribution img');
      const photoURL = await photo.evaluate(image => image.src);
      assert.equal(await photo.getAttribute('loading'), 'lazy', 'The distribution map should be eligible for lazy loading');
      await photo.scrollIntoViewIfNeeded();
      await page.waitForFunction(image => image.complete && image.naturalWidth > 0, await photo.elementHandle());
      assert.ok(requested.has(photoURL), 'The distribution map loads when the reader reaches it');
      assert.ok(![...requested].some(src => /\.gif(?:\?|$)/i.test(src)), 'An animated GIF loaded in reduced motion');
      const futurePage = await browserPage({ ...pageOptions, reducedMotion: 'reduce' });
      await checkExpiredProgram(futurePage);
      await checkArchivePeriod(futurePage);
      await futurePage.close();
    }
    await checkPublicationReading(page, mobile);
    await checkCalendar(page, mobile);
    await page.goto(url + 'calendar/a-forum-2026/');
    const report = page.getByRole('main').getByRole('link', {name: 'Репортаж A–House On Air'});
    const reportGaps = await renderedWordGaps(report);
    assert.equal(reportGaps.length, 3);
    assert.ok(reportGaps.every(gap => gap > 1), 'All three word spaces in the A–Forum report link must be visible');
    await checkVisitorLinks(page, mobile);
    await checkFooterDocuments(page, mobile);
    await checkFeaturePages(page, url, {mobile});
    await checkClubApplication(page);
    await checkConsentReturn(page);
    console.log('Publication reading, club application and visible word space verified at ' + width + ' px (' + gap.toFixed(2) + ' px).');
    await page.close();
  }
}

try {
  if (useWebKit) {
    browser = await webkit.launch();
    await checkWebKit();
  } else {
    const launchOptions = { channel: 'chrome' };
    browser = await chromium.launch(launchOptions);
    await checkChrome(launchOptions);
    await browser.close();
    // The image-heavy project pages and the local transport fixtures use separate browser processes.
    browser = await chromium.launch(launchOptions);
    await checkTheme(browser, url);
    await checkMembershipTransport(browser);
  }
} finally {
  await browser?.close();
  server.close();
}
