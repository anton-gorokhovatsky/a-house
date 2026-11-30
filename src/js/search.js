const stopWords = new Set(['а', 'бы', 'в', 'во', 'где', 'для', 'и', 'как', 'мне', 'на', 'об', 'по', 'про', 'с', 'свое', 'свою', 'у', 'хочу', 'я']);
const plural = new Intl.PluralRules('ru');
const resultNames = { one: 'результат', few: 'результата', many: 'результатов', other: 'результата' };
const summaryMatch = 20;
const catalogue = () => import('./search-catalogue.js').then(module => module.default);

function words(text) {
  return (String(text ?? '').normalize('NFKC').toLocaleLowerCase('ru').replaceAll('ё', 'е').match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter(word => !stopWords.has(word));
}

function contains(list, term) {
  return list.some(word => word === term || (term.length >= 4 && word.startsWith(term)));
}

function score(item, terms) {
  const title = words(item.title);
  const focused = [...title, ...words(item.keywords)];
  if (words(item.suggestion).join(' ') === terms.join(' ')) return 100;
  if (terms.every(term => contains(title, term))) return 60 + (item.guide ? 10 : 0);
  if (terms.every(term => contains(focused, term))) return item.guide ? 65 : 40;
  const all = [...focused, ...words(item.summary)];
  return terms.every(term => contains(all, term)) ? summaryMatch : 0;
}

function maySearchDirectory(terms, matches) {
  if (matches.some(({ item }) => !item.guide && item.section === 'Справочник A–Index')) return true;
  if (matches.some(match => match.score > summaryMatch) || !terms.length ||
    terms.some(term => /^(клуб|член|аренд|зал|выстав|билет|календар|событи|встреч|подпис|скачат|газет|журнал|контакт|вход|адрес)/.test(term))) return false;
  return terms.length <= 3 || terms.some(term => /^(бюро|архитектор|проектиров|дизайнер|светодизайн|портфолио)/.test(term));
}

function resultRow(item, externalMark) {
  const row = document.createElement('li');
  const kind = document.createElement('p');
  const title = document.createElement('h2');
  const link = document.createElement('a');
  const summary = document.createElement('p');
  kind.className = 'home-meta';
  kind.textContent = item.section;
  link.href = item.href;
  const lastGlyph = item.title.match(/[^\s\p{M}]\p{M}*$/u)?.[0];
  if (link.origin !== location.origin && externalMark && lastGlyph) {
    const ending = document.createElement('span');
    ending.className = 'external-link-ending';
    ending.append(lastGlyph, externalMark.cloneNode(true));
    link.append(item.title.slice(0, -lastGlyph.length), ending);
  } else {
    link.textContent = item.title;
  }
  title.append(link);
  summary.textContent = item.summary ?? '';
  row.append(kind, title, summary);
  return row;
}

function attachSearch(root) {
  const form = root.querySelector('form');
  const input = form.elements.q;
  const examples = root.querySelector('.search-suggestions');
  const response = root.querySelector('.search-response');
  const status = response.querySelector('.search-status');
  const list = response.querySelector('.search-results');
  const external = response.querySelector('.search-external');
  const index = external.querySelector('a');
  const indexURL = index.href;
  const externalMark = index.querySelector('.external-link-mark');
  const panel = root.querySelector('.header-search-panel');
  const toggle = document.querySelector('.header-search-toggle');
  const menu = document.querySelector('#t-header .site-menu-toggle');
  const compact = matchMedia('(max-width: 61.25em)');
  const scrollArea = () => panel && (compact.matches ? root : panel);
  let pending = 0;
  let restoringFocus = false;

  function open() {
    if (!panel || !panel.hidden) return;
    if (menu?.getAttribute('aria-expanded') === 'true') menu.click();
    panel.hidden = false;
    root.dataset.open = '';
    toggle.setAttribute('aria-expanded', 'true');
  }

  function close(returnFocus = false) {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    delete root.dataset.open;
    toggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) {
      restoringFocus = true;
      (compact.matches ? toggle : input).focus({ preventScroll: true });
      restoringFocus = false;
    }
  }

  function reset() {
    pending++;
    list.replaceChildren();
    external.hidden = true;
    response.hidden = true;
    examples.hidden = false;
  }

  async function show(query, focusResults = false) {
    input.value = query;
    reset();
    if (!query) {
      input.focus({ preventScroll: true });
      return;
    }
    const request = pending;
    const terms = words(query);
    if (panel) examples.hidden = true;
    status.textContent = 'Ищем…';
    response.hidden = false;
    let items;
    try {
      items = await catalogue();
    } catch {
      if (request !== pending) return;
      status.textContent = 'Не удалось загрузить поиск. Нажмите «Найти», чтобы повторить.';
      return;
    }
    if (request !== pending) return;
    const matches = terms.length ? items.map(item => ({ item, score: score(item, terms) }))
      .filter(result => result.score > 0).sort((a, b) => b.score - a.score) : [];
    for (const { item } of matches) list.append(resultRow(item, externalMark));
    status.textContent = matches.length ? matches.length + ' ' + resultNames[plural.select(matches.length)]
      : 'На A–House ничего не найдено. Попробуйте другое название или более короткий запрос.';
    if (maySearchDirectory(terms, matches)) {
      const destination = new URL(indexURL);
      destination.searchParams.set('s', query);
      index.href = destination.href;
      external.hidden = false;
    }
    if (focusResults && panel && !panel.hidden) {
      scrollArea().scrollTop = 0;
      status.focus({ preventScroll: true });
    }
  }

  form.hidden = false;
  examples.hidden = false;

  if (panel) {
    root.hidden = false;
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      if (!panel.hidden) close(true);
      else {
        open();
        input.focus({ preventScroll: true });
      }
    });
    root.querySelector('[data-search-close]').addEventListener('click', () => close(true));
    input.addEventListener('focus', () => { if (!restoringFocus) open(); });
    input.addEventListener('click', open);
    root.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' && event.target === input && panel.hidden) {
        event.preventDefault();
        open();
      }
    });
    for (const name of ['click', 'focusin']) {
      document.addEventListener(name, event => {
        if (!root.contains(event.target) && !toggle.contains(event.target)) close();
      });
    }
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || panel.hidden) return;
      event.preventDefault();
      close(true);
    });
    compact.addEventListener('change', () => {
      if (panel.hidden && !compact.matches && document.activeElement === toggle) {
        restoringFocus = true;
        input.focus({ preventScroll: true });
        restoringFocus = false;
      }
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      open();
      show(input.value.trim(), compact.matches);
    });
    input.addEventListener('input', reset);
    examples.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (!link || !plainClick(event)) return;
      event.preventDefault();
      show(new URL(link.href).searchParams.get('q'), true);
    });
  }

  function plainClick(event) {
    return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  }

  response.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || !plainClick(event)) return;
    const entry = { from: location.href, href: link.href, query: input.value.trim(), scrollY: window.scrollY,
      panelScroll: scrollArea()?.scrollTop ?? 0 };
    history.replaceState({ ...history.state, searchReturn: entry }, '');
    if (panel && link.origin === location.origin && link.pathname === location.pathname) close();
  });

  function restoreQuery() {
    const entry = history.state?.searchReturn;
    if (entry?.from !== location.href) return;
    const state = { ...history.state };
    delete state.searchReturn;
    history.replaceState(state, '');
    open();
    show(entry.query).then(() => {
      if ((panel && panel.hidden) || entry.from !== location.href) return;
      const link = [...response.querySelectorAll('a[href]')].find(item => item.href === entry.href);
      window.scrollTo({ top: entry.scrollY, behavior: 'instant' });
      if (panel) scrollArea().scrollTop = entry.panelScroll;
      link?.focus({ preventScroll: true });
    });
  }
  window.addEventListener('pageshow', event => {
    if (event.persisted || performance.getEntriesByType('navigation')[0]?.type === 'back_forward') restoreQuery();
  });
  window.addEventListener('popstate', restoreQuery);

  if (!panel) {
    const query = (new URLSearchParams(location.search).get('q') ?? '').slice(0, 120).trim();
    if (query) show(query);
  }
}

const search = document.querySelector('[data-search]');
if (search) attachSearch(search);
