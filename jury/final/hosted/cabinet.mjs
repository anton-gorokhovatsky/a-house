import { backend } from './config.js';
import { cabinetMarkup, displayText, catalogueContent, headerContent, projectsId, signInContent, workContent, workNavigation, regulationsHref } from './views.js';
import { FinalVoting } from './voting.js';
import { FinalGallery } from './gallery.js';
import { SessionPdfs } from './sheets.js';
import { rankingContent, rankingRows } from './ranking.js';
import { loginAttemptTag } from './login-attempt.js';

const cabinet = document.querySelector('#cabinet');
const formOptions = { logo: './logo.svg', method: 'dialog', action: '#' };
const workId = /^[a-f0-9]{24}$/;
const authError = 'Проверьте логин и пароль для кабинета жюри.';
let session;
let works = [];
let pendingPdf;
let cachedPdf;
let pdfs;
let voting;
let gallery;
let closeGallery;
const loginKey = 'jury.login.v1';
const sessionKey = 'jury.session.v1/' + backend.origin;
const validUserId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
let sessionEpoch = 0;
const mastheadObserver = new ResizeObserver(([{ target }]) => {
  if (target.isConnected) measureMasthead(target);
});

class AccessEnded extends Error {}

function readSession() {
  try {
    const item = JSON.parse(sessionStorage.getItem(sessionKey));
    if (typeof item?.token === 'string' && item.token && typeof item.refresh === 'string' && item.refresh &&
        Number.isFinite(item.validUntil) && validUserId.test(item.userId)) return item;
  } catch { /* Storage may be unavailable in this browser. */ }
  return null;
}

function request(route, { method = 'GET', token, body, range, loginAttempt, signal = AbortSignal.timeout(12000) } = {}) {
  const headers = { apikey: backend.publishableKey };
  if (token) headers.authorization = 'Bearer ' + token;
  if (range) headers.range = range;
  if (body) headers['content-type'] = 'application/json';
  if (loginAttempt) headers['x-client-info'] = loginAttempt;
  return fetch(backend.origin + route, {
    method, headers, signal, credentials: 'omit', cache: 'no-store', redirect: 'error',
    body: body ? JSON.stringify(body) : undefined
  });
}

function setSession({ access_token, refresh_token, expires_in, user }) {
  if (typeof access_token !== 'string' || !access_token || typeof refresh_token !== 'string' || !refresh_token ||
      !Number.isFinite(expires_in) || expires_in <= 0 || !validUserId.test(user?.id)) throw new Error('Invalid session');
  session = { token: access_token, refresh: refresh_token, userId: user.id, validUntil: Date.now() + expires_in * 1000 };
  try { sessionStorage.setItem(sessionKey, JSON.stringify(session)); } catch { /* In-memory sign-in still works. */ }
}

async function accessToken(force = false) {
  if (!session) return null;
  if (!force && session.validUntil > Date.now() + 30000) return session.token;
  const starting = session;
  starting.refreshing ??= (async () => {
    try {
      const response = await request('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', body: { refresh_token: starting.refresh }
      });
      if (session !== starting) return null;
      if ([400, 401, 403].includes(response.status)) throw new AccessEnded();
      if (!response.ok) throw new Error('Session refresh unavailable');
      const refreshed = await response.json();
      if (session !== starting) return null;
      setSession(refreshed);
      return session.token;
    } finally {
      starting.refreshing = null;
    }
  })();
  return starting.refreshing;
}

async function authorizedRequest(route, options = {}) {
  const epoch = sessionEpoch;
  try {
    const token = await accessToken();
    if (!token || epoch !== sessionEpoch) throw new AccessEnded();
    let response = await request(route, { ...options, token });
    if (response.status === 401 && epoch === sessionEpoch) {
      const renewed = await accessToken(session?.token === token);
      if (!renewed || epoch !== sessionEpoch) throw new AccessEnded();
      response = await request(route, { ...options, token: renewed });
      if (response.status === 401) throw new AccessEnded();
    }
    return response;
  } catch (error) {
    if (error instanceof AccessEnded && epoch === sessionEpoch) leave({ message: 'Срок входа истёк. Войдите ещё раз.' });
    throw error;
  }
}

async function checkPdfAccess(epoch) {
  try {
    if (epoch !== sessionEpoch || !await accessToken() || epoch !== sessionEpoch) throw new AccessEnded();
  } catch (error) {
    if (error instanceof AccessEnded && epoch === sessionEpoch) leave({ message: 'Срок входа истёк. Войдите ещё раз.' });
    throw error;
  }
}

function showSignIn({ message = '', initial = false } = {}) {
  if (!initial || !cabinet.querySelector('.login-card')) cabinet.innerHTML = signInContent({ ...formOptions, message });
  document.title = 'Вход для жюри · Меняя привычное';
  const form = cabinet.querySelector('form');
  const login = form.elements.login;
  try { if (!login.value) login.value = sessionStorage.getItem(loginKey) || ''; } catch { /* Optional on a shared device. */ }
  login.addEventListener('input', () => {
    try { sessionStorage.setItem(loginKey, login.value); } catch { /* The current form stays editable. */ }
  });
  form.querySelector('button').disabled = false;
  form.addEventListener('submit', signIn);
  if (message) form.querySelector('#password').focus();
}

function signInError(form, message, field) {
  const button = form.querySelector('button');
  button.disabled = false;
  button.textContent = 'Войти';
  let error = form.querySelector('#login-error');
  if (!error) {
    error = document.createElement('p');
    error.id = 'login-error';
    error.className = 'form-error';
    error.setAttribute('role', 'alert');
    button.before(error);
  }
  error.textContent = displayText(message);
  const target = field || button;
  target.setAttribute('aria-describedby', error.id);
  target.focus();
}

async function passwordSession(email, password) {
  const match = /^(jury-[0-9]{2})@jury\.example\.com$/i.exec(email);
  const loginAttempt = match ? await loginAttemptTag(match[1]).catch(() => undefined) : undefined;
  const grant = address => request('/auth/v1/token?grant_type=password', {
    method: 'POST', loginAttempt,
    body: { email: address, password }
  });
  const primary = await grant(email);
  if (!match || ![400, 401, 403].includes(primary.status)) return primary;
  const problem = await primary.json().catch(() => null);
  if ((problem?.error_code ?? problem?.code) !== 'invalid_credentials') return primary;
  const backup = await grant(match[1].toLowerCase() + '+backup@jury.example.com').catch(() => null);
  return backup?.ok ? backup : primary;
}

async function signIn(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button');
  if (button.disabled) return;
  const fields = new FormData(form);
  const login = fields.get('login').trim();
  const email = login.includes('@') ? login : login.toLowerCase() + '@jury.example.com';
  button.disabled = true;
  button.textContent = 'Входим…';
  form.querySelector('#login-error')?.remove();
  for (const element of form.querySelectorAll('[aria-describedby="login-error"]')) element.removeAttribute('aria-describedby');
  try {
    const response = await passwordSession(email, fields.get('password'));
    if ([400, 401, 403].includes(response.status)) return signInError(form, authError, form.elements.password);
    if (!response.ok) throw new Error('Sign-in unavailable');
    setSession(await response.json());
  } catch {
    return signInError(form, 'Кабинет временно недоступен. Попробуйте войти ещё раз.');
  }
  await openCabinet();
}

function sessionNotice(message, retry) {
  cabinet.innerHTML = headerContent(formOptions) + cabinetMarkup('<main class="scene"><div class="wrap content">' +
    '<p role="status">' + message + '</p>' + (retry ? '<button class="secondary" data-retry>Повторить загрузку</button>' : '') +
    '</div></main>');
  bindMasthead();
  if (retry) cabinet.querySelector('[data-retry]').onclick = openCabinet;
}

async function openCabinet() {
  const epoch = sessionEpoch;
  sessionNotice('Открываем кабинет…', false);
  const sheet = new FinalVoting((rpc, body) => authorizedRequest('/rest/v1/rpc/' + rpc, { method: 'POST', body }), () => {
    if (voting !== sheet) return;
    if (cabinet.querySelector('.works') || location.hash.startsWith('#rating') && !cabinet.querySelector('#voting')) showCatalogue();
    else if (location.hash.startsWith('#rating/work/')) updateRankNavigation();
  }, session.userId);
  try {
    const [result] = await Promise.all([
      authorizedRequest('/rest/v1/jury_works?select=id,title,bytes&order=position'),
      sheet.load().catch(() => {}) // A work can retry its score sheet independently.
    ]);
    if (epoch !== sessionEpoch) return;
    if (result.status === 403) return leave({ message: 'Для этого аккаунта доступ к работам закрыт.' });
    if (!result.ok) throw new Error('Catalogue unavailable');
    const items = await result.json();
    if (epoch !== sessionEpoch) return;
    if (Array.isArray(items) && items.length === 0) return leave({ message: 'Для этого аккаунта доступ к работам закрыт.' });
    if (!Array.isArray(items) || items.length !== 15 || !items.every(item =>
      workId.test(item.id) && typeof item.title === 'string' && Number.isSafeInteger(item.bytes) && item.bytes > 0)) {
      throw new Error('Incomplete catalogue');
    }
    works = items;
    voting = sheet;
    pdfs ??= new SessionPdfs(authorizedRequest, () => checkPdfAccess(epoch));
    gallery = new FinalGallery(pdfs);
    showCatalogue();
    settleCatalogueAnchor();
  } catch {
    if (epoch === sessionEpoch) sessionNotice('Не удалось загрузить кабинет. Можно повторить попытку.', true);
  }
}

function measureMasthead(header) {
  document.documentElement.style.setProperty('--masthead-height', header.getBoundingClientRect().height + 'px');
}

function bindMasthead() {
  const header = cabinet.querySelector('.masthead');
  mastheadObserver.disconnect();
  if (header.hasAttribute('data-sticky')) {
    measureMasthead(header);
    mastheadObserver.observe(header);
  } else {
    document.documentElement.style.removeProperty('--masthead-height');
  }
  header.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    try { sessionStorage.removeItem(loginKey); } catch { /* Optional remembered login. */ }
    leave(undefined, true);
  });
}

function cancelDownload() {
  if (pendingPdf) {
    pendingPdf.abort.abort();
    pendingPdf.preview?.close();
    pendingPdf = null;
  }
}

function forgetPdf() {
  if (cachedPdf) URL.revokeObjectURL(cachedPdf.url);
  cachedPdf = null;
}

let regulationsFile;

function forgetRegulations() {
  if (regulationsFile) URL.revokeObjectURL(regulationsFile.href);
  regulationsFile = null;
}

async function loadRegulations(source) {
  if (!source) return null;
  if (regulationsFile?.source === source) return regulationsFile.href;
  const epoch = sessionEpoch;
  try {
    const path = new URL(source).pathname;
    const response = await authorizedRequest('/storage/v1/object/authenticated/jury-final/regulations' + path + '.pdf', {
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) return source;
    const pdf = await response.blob();
    if (epoch !== sessionEpoch) return null;
    if (pdf.type !== 'application/pdf' || !pdf.size) return source;
    if (regulationsFile?.source !== source) {
      forgetRegulations();
      regulationsFile = { source, href: URL.createObjectURL(pdf) };
    }
    return regulationsFile.href;
  } catch {
    return source;
  }
}

const finalistBrief = {"id":"brief-final-1c7ed76d7623","bytes":6324656};

function scrollToProjects(projects, animate = false) {
  const smooth = animate && matchMedia('(prefers-reduced-motion: no-preference)').matches;
  projects.focus({ preventScroll: true });
  projects.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
}

function settleCatalogueAnchor() {
  const target = document.activeElement;
  const header = cabinet.querySelector('.masthead[data-sticky]');
  if (!header || document.fonts.status !== 'loading' ||
      !target?.matches('#' + projectsId + ', .project-list .work-link')) return;

  // Fonts can shift the content above an anchor after the initial layout.
  const interaction = new AbortController();
  const stop = () => interaction.abort();
  for (const type of ['pointerdown', 'wheel', 'touchmove', 'keydown']) {
    window.addEventListener(type, stop, { once: true, passive: true, signal: interaction.signal });
  }
  const reveal = () => {
    if (!interaction.signal.aborted && document.activeElement === target) {
      measureMasthead(header);
      target.scrollIntoView({ block: target.id === projectsId ? 'start' : 'nearest', behavior: 'instant' });
    }
    stop();
  };
  void document.fonts.ready.then(() => requestAnimationFrame(reveal));
}

function catalogueRoute() {
  const [route, query = ''] = location.hash.slice(1).split('?');
  const [area, part, detail] = route.split('/');
  const fromRanking = area === 'rating' && part === 'work';
  const id = fromRanking ? detail : part;
  const work = (area === 'work' || fromRanking) && works.find(item => item.id === id);
  const ranked = area === 'rating' && !work;
  const sort = new URLSearchParams(query).get('by');
  const suffix = sort && voting.data?.criteria.some(c => c.key === sort) ? '?by=' + encodeURIComponent(sort) : '';
  return { route, area, id, fromRanking, work, ranked, sort, suffix };
}

function workNeighborLinks({ work, fromRanking, sort, suffix }) {
  const orderedWorks = fromRanking ? rankingRows(works, voting, sort).rows.map(row => row.work) : works;
  const index = orderedWorks.indexOf(work);
  const href = neighbor => neighbor && (fromRanking ? '#rating/work/' + neighbor.id + suffix : '#work/' + neighbor.id);
  return { previousHref: href(orderedWorks[index - 1]), nextHref: index >= 0 ? href(orderedWorks[index + 1]) : undefined };
}

function updateRankNavigation() {
  const ballot = cabinet.querySelector('#voting');
  if (!ballot) return;
  const current = ballot.parentElement.querySelector('.work-neighbors');
  const links = workNeighborLinks(catalogueRoute());
  if (current?.querySelector('[rel=prev]')?.getAttribute('href') === links.previousHref &&
      current?.querySelector('[rel=next]')?.getAttribute('href') === links.nextHref) return;
  const focused = current?.contains(document.activeElement) && document.activeElement.rel;
  current?.remove();
  ballot.insertAdjacentHTML('afterend', workNavigation(links));
  if (focused) {
    const nav = ballot.parentElement.querySelector('.work-neighbors');
    (nav?.querySelector('[rel="' + focused + '"]') || nav?.querySelector('a'))?.focus({ preventScroll: true });
  }
}

function showCatalogue({ animateProjects = false } = {}) {
  cancelDownload();
  closeGallery?.();
  closeGallery = null;
  if (!session || !works.length) return;
  if (location.hash === regulationsHref) {
    void showRegulations();
    return;
  }
  const state = catalogueRoute();
  const { route, area, id, fromRanking, work, ranked, sort, suffix } = state;
  let content;
  if (work) {
    if (cachedPdf && cachedPdf.id !== work.id) forgetPdf();
    content = workContent(work, {
      navigationContent: workNavigation(workNeighborLinks(state)),
      catalogueHref: fromRanking ? '#rating/' + work.id + suffix : '#list/' + work.id,
      returnLabel: fromRanking ? 'К моему рейтингу' : 'К списку работ',
      galleryContent: '<section class="sheets" aria-label="Материалы проекта"></section>',
      hostedPdf: true,
      votingContent: '<section class="ballot" id="voting" aria-label="Оценка работы"></section>'
    });
  } else if (ranked) {
    content = rankingContent(works, voting, sort);
  } else {
    content = catalogueContent(works, key => '#work/' + key, voting.scored, voting.data, voting.regulationsUrl);
    if (!voting.data) content = content.replace('</ul>', '</ul><p class="status">Не удалось загрузить регламент и ваши оценки.</p>' +
      '<button type="button" class="secondary" data-retry>Повторить загрузку</button>');
  }
  const section = work ? 'work' : ranked ? 'rating' : 'works';
  cabinet.innerHTML = headerContent({ ...formOptions, section, showRanking: voting.data?.role !== 'observer' }) + content;
  document.title = (work?.title ?? (ranked ? 'Мой рейтинг работ' : 'Работы финалистов')) + ' · Меняя привычное';
  bindMasthead();
  const focusId = area === 'list' ? id : ranked && workId.test(id || '') ? 'rank-' + id : null;
  const projects = route === projectsId || route === 'works' ? document.getElementById(projectsId) : null;
  if (projects) {
    scrollToProjects(projects, animateProjects);
  } else {
    const focus = (focusId && document.getElementById(focusId)) || cabinet.querySelector('main h1');
    const isHeading = focus.tagName === 'H1';
    if (isHeading) focus.tabIndex = -1;
    if (section === 'works') {
      focus.focus();
    } else {
      focus.focus({ preventScroll: true });
      if (isHeading) window.scrollTo({ top: 0, behavior: 'instant' });
      else focus.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }
  const retry = cabinet.querySelector('[data-retry]');
  if (retry) retry.onclick = openCabinet;
  const brief = cabinet.querySelector('[data-brief]');
  if (brief) brief.onclick = event => openPdf(finalistBrief, event.currentTarget);
  const order = cabinet.querySelector('#ranking-order');
  if (order) order.onchange = () => {
    history.replaceState(null, '', '#rating?by=' + encodeURIComponent(order.value));
    showCatalogue();
    cabinet.querySelector('#ranking-order')?.focus();
  };
  if (work) {
    cabinet.querySelector('#open-pdf').addEventListener('click', event => openPdf(work, event.currentTarget));
    closeGallery = gallery.mount(cabinet.querySelector('.sheets'), work);
    voting.mount(work.id, cabinet.querySelector('#voting'));
  }
}

function resetSession(revoke) {
  sessionEpoch++;
  mastheadObserver.disconnect();
  document.documentElement.style.removeProperty('--masthead-height');
  try { sessionStorage.removeItem(sessionKey); } catch { /* Storage may be disabled. */ }
  const token = session?.token;
  session = null;
  works = [];
  voting = null;
  closeGallery?.();
  closeGallery = null;
  gallery = null;
  forgetRegulations();
  cancelDownload();
  pdfs?.close();
  pdfs = null;
  forgetPdf();
  if (revoke && token) request('/auth/v1/logout?scope=local', { method: 'POST', token }).catch(() => {});
}

function leave(feedback, revoke = false) {
  resetSession(revoke);
  showSignIn(feedback);
}

function pdfPreview() {
  const preview = window.open('about:blank', '_blank');
  if (preview) {
    preview.opener = null;
    preview.document.title = 'Загрузка PDF';
    preview.document.body.textContent = 'Загружаем PDF…';
  }
  return preview;
}

async function showRegulations() {
  const epoch = sessionEpoch;
  sessionNotice('Открываем положение о работе жюри…', false);
  const href = await loadRegulations(voting.regulationsUrl);
  if (epoch !== sessionEpoch || location.hash !== regulationsHref) return;
  if (href) location.replace(href);
  else sessionNotice('Положение о работе жюри пока недоступно.', true);
}

async function openRegulations(event) {
  const source = voting.regulationsUrl;
  const preview = pdfPreview();
  if (!preview) return;
  event.preventDefault();
  const epoch = sessionEpoch;
  const href = await loadRegulations(source);
  if (preview.closed) return;
  if (epoch !== sessionEpoch || !href) preview.close();
  else preview.location.replace(href);
}

async function openPdf(work, button) {
  if (pendingPdf) return;
  const oldLink = cabinet.querySelector('#pdf-link');
  oldLink?.remove();
  const preview = pdfPreview();
  const download = { preview, abort: new AbortController() };
  pendingPdf = download;
  const caption = button.querySelector('#work-pdf-label') ?? button;
  const label = caption.textContent;
  button.disabled = true;
  caption.textContent = 'Загружаем PDF…';
  let notice = cabinet.querySelector('#pdf-notice');
  if (!notice) {
    notice = document.createElement('p');
    notice.id = 'pdf-notice';
    notice.className = 'status';
    notice.setAttribute('role', 'status');
    button.closest('.materials').after(notice);
  }
  notice.textContent = '';
  try {
    if (cachedPdf?.id === work.id && cachedPdf.bytes === work.bytes) {
      await pdfs.checkAccess(download.abort.signal);
    } else {
      const body = await pdfs.read(work, 0, work.bytes, download.abort.signal);
      if (pendingPdf !== download) return;
      if (body.size !== work.bytes || body.type !== 'application/pdf') throw new Error('PDF incomplete');
      forgetPdf();
      cachedPdf = { id: work.id, bytes: work.bytes, url: URL.createObjectURL(body) };
    }
    if (pendingPdf !== download) return;
    const pdfUrl = cachedPdf.url;
    if (preview && !preview.closed) preview.location.replace(pdfUrl);
    else {
      const link = document.createElement('a');
      link.id = 'pdf-link';
      link.href = pdfUrl;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'Открыть загруженный PDF';
      notice.append(link);
      link.focus();
    }
  } catch {
    if (pendingPdf !== download) return;
    preview?.close();
    notice.textContent = displayText('PDF не загрузился. Попробуйте открыть его ещё раз.');
  } finally {
    if (pendingPdf === download) {
      pendingPdf = null;
      button.disabled = false;
      caption.textContent = label;
      if (!notice.textContent) notice.remove();
    }
  }
}

cabinet.addEventListener('focusin', event => {
  const header = cabinet.querySelector('.masthead[data-sticky]');
  const control = event.target;
  if (!header || control.id === projectsId || !control.closest('main') || control.closest('dialog')) return;
  requestAnimationFrame(() => {
    if (!header.isConnected || document.activeElement !== control) return;
    const target = control.closest('label') || control;
    const bounds = target.getBoundingClientRect();
    if (bounds.bottom > 0 && bounds.top < header.getBoundingClientRect().bottom) {
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  });
});

cabinet.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest?.('a');
  if (link?.getAttribute('href') === regulationsHref && voting?.regulationsUrl) {
    void openRegulations(event);
    return;
  }
  const hash = '#' + projectsId;
  if (link?.getAttribute('href') !== hash) return;
  event.preventDefault();
  if (location.hash !== hash) history.pushState(null, '', hash);
  const projects = document.getElementById(projectsId);
  if (projects) scrollToProjects(projects, true);
  else showCatalogue({ animateProjects: true });
});

window.addEventListener('hashchange', showCatalogue);
session = readSession();
if (session) openCabinet();
else showSignIn({ initial: true });
