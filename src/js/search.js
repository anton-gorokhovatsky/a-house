const search = document.querySelector('.site-search');
const form = search.querySelector('form');
const input = form.elements.q;
const query = (new URLSearchParams(location.search).get('q') ?? '').slice(0, 120).trim();
const stopWords = new Set(['а', 'бы', 'в', 'во', 'где', 'для', 'и', 'как', 'мне', 'на', 'об', 'по', 'про', 'с', 'свое', 'свою', 'хочу', 'я']);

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
  return terms.every(term => contains(all, term)) ? 20 : 0;
}

form.hidden = false;
input.value = query;
search.querySelector('.search-suggestions').hidden = false;
if (query) {
  const terms = words(query);
  const catalogue = JSON.parse(search.dataset.searchCatalogue);
  const matches = terms.length ? catalogue.map(item => ({ item, score: score(item, terms) }))
    .filter(result => result.score > 0).sort((a, b) => b.score - a.score) : [];
  const names = { one: 'результат', few: 'результата', many: 'результатов', other: 'результата' };
  const resultSection = search.querySelector('.search-response');
  const indexSearch = resultSection.querySelector('.search-external');
  const index = indexSearch.querySelector('a');
  const externalMark = index.querySelector('.external-link-mark');
  resultSection.hidden = false;
  resultSection.querySelector('.search-status').textContent = matches.length
    ? matches.length + ' ' + names[new Intl.PluralRules('ru').select(matches.length)]
    : 'На A–House ничего не найдено.';
  const list = resultSection.querySelector('.search-results');
  for (const { item } of matches) {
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
    list.append(row);
  }
  const matchingProfile = matches.some(({ item }) => !item.guide && item.section === 'Справочник A–Index');
  indexSearch.hidden = !terms.length || (matches.length > 0 && !matchingProfile);
  const destination = new URL(index.href);
  destination.searchParams.set('s', query);
  index.href = destination.href;
}
