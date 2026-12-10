import { eventDestination, isScheduledEvent } from './calendar.mjs';
import { festivalEditionLink } from './festival-routes.mjs';
import { editorialText } from './typography.mjs';

export function renderSearchCatalogue(routes, project, base) {
  const [findBureau, submitBureau] = project.entryLinks;
  const directoryPage = routes.find(page => project.href === '@@ROOT@@' + page.slug + '/');
  const own = (path, title, summary, keywords, suggestion) => ({
    href: base + path, title, summary, keywords, suggestion, section: 'A–House', guide: true
  });
  const directory = (href, title, summary, keywords, suggestion) => ({
    href, title, summary, keywords, suggestion, section: 'Справочник A–Index', guide: true
  });
  const guides = [
    own(directoryPage.slug + '/', directoryPage.searchTitle, directoryPage.description, directoryPage.searchKeywords),
    directory(findBureau.href, findBureau.title, 'Рубрика «Архитектура» с портфолио, контактами и фильтрами.',
      'архитектор для проекта проектная команда найти архитектурное бюро подобрать архитектора девелопер', 'Найти бюро для проекта'),
    directory(submitBureau.href, submitBureau.title, 'Анкета для включения бюро в справочник.',
      'добавить представить показать зарегистрировать разместить бюро портфолио подать заявку справочник я архитектор', 'Подать заявку от бюро'),
    own('calendar/', 'Календарь событий', 'Даты, площадки и условия участия в лекциях, дискуссиях и выставках.',
      'посмотреть ближайшие дискуссии выбрать дискуссию программа лекций афиша встречи для девелоперов выставки', 'Выставки и встречи'),
    own('news/', 'Журнал A–News', 'Новые статьи и фотоистории об архитектуре, дизайне и культуре.',
      'почитать об архитектуре читать журнал свежие публикации статьи об архитектуре интересуюсь архитектурой anews', 'Новые статьи A–News'),
    own('club/#programs', 'Программы клуба A–House', 'Уровни членства, взносы и порядок вступления.',
      'вступить войти попасть в клуб подать заявку стать участником членом клуба вступление в клубе клубная карта клубную карту клубные карты условия членства членство членский взнос A-Member A-Patron Platinum', 'Как вступить в клуб'),
    directory('https://aindexproject.com/services/light/', 'Светодизайн в A–Index', 'Бюро и специалисты по свету.',
      'найти светодизайнера подобрать светодизайнер светодизайнеры освещение проект свет'),
    directory('https://aindexproject.com/services/fotografiya/', 'Архитектурные фотографы в A–Index', 'Портфолио и контакты фотографов.',
      'найти фотографа фотограф архитектурный фотограф архитектурная съёмка'),
    directory('https://aindexproject.com/services/konsalting/', 'Консалтинг в A–Index', 'Команды, которые консультируют по архитектурным и девелоперским проектам.',
      'найти консультанта консалтер консалтеры консалтинг девелопмент градостроительный'),
    directory('https://aindexproject.com/vacancies/', 'Вакансии в A–Index', 'Работа у архитектурных бюро и компаний.',
      'найти работу вакансии архитектора архитектурное бюро ищу работу трудоустройство стажировка'),
    directory(new URL('subscription/', project.directoryUrl).href, 'Условия размещения вакансии в A–Index', 'Разовая публикация вакансии и годовая подписка для работодателей.',
      'разместить вакансию подать объявление работодатель работодателю найти сотрудника опубликовать вакансию'),
    directory(new URL('products/', project.directoryUrl).href, 'Поставщики в A–Index', 'Материалы, мебель, свет и другие товары для проектов.',
      'найти выбрать поставщик поставщики поставщика поставщиков поставщику мебели мебель осветительных приборов свет света материалов отделочных материал отделка'),
    own('#visit', 'Дома и адреса', 'Адреса, часы работы, программы и меню кафе двух Домов.',
      'как добраться часы работы когда работает открыто со скольки адрес большой афанасьевский дом предпринимателя кафе кофейня меню finch финч'),
    own('rent/', 'Аренда пространств', 'Пространства двух Домов, условия аренды и запрос на дату.',
      'снять арендовать забронировать зал зала залов площадка площадку площадки пространство пространства помещений помещение аренда аренды для встречи мероприятия лекции', 'Аренда пространств'),
    own('press/#print-archive', 'Архив печатных номеров', 'Газеты и журналы A–Press по выпускам.',
      'печатный выпуск газета старые номера архива pdf')
  ];
  const catalogue = new Map(guides.map(item => [item.href, item]));
  for (const { studio, href, text } of project.feature.portfolios) {
    catalogue.set(href, { href, title: studio, summary: text, section: 'Справочник A–Index' });
  }
  const novoe = new URL('organisations/novoe/', project.directoryUrl).href;
  catalogue.set(novoe, { href: novoe, title: 'Бюро «Новое»', summary: 'Портфолио и контакты архитектурного бюро.', section: 'Справочник A–Index' });
  for (const page of routes) {
    if (page.unlisted || ['home', 'search', '404'].includes(page.slug)) continue;
    const event = page.event;
    if (event && (!isScheduledEvent(event) || festivalEditionLink(event))) continue;
    const href = event ? eventDestination(event, base + 'calendar/') : base + page.slug + '/';
    if (catalogue.has(href)) continue;
    catalogue.set(href, {
      href, title: event?.title ?? page.searchTitle ?? page.title, summary: event?.summary ?? page.description,
      keywords: event ? [event.venue, event.kind].filter(Boolean).join(' ') : page.searchKeywords ?? '',
      exactQuery: page.searchExactQuery,
      section: event ? 'Календарь' : page.journal ? 'Журнал A–News' : page.pressBook ? 'Книги A–Press' : 'A–House'
    });
  }
  const items = [...catalogue.values()].map(item => ({
    ...item, title: editorialText(item.title), summary: item.summary && editorialText(item.summary)
  }));
  const suggestions = guides.filter(item => item.suggestion);
  const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  const suggestionLink = ({ suggestion }) =>
    `<a href="${base}search/?q=${encodeURIComponent(suggestion)}">${escape(suggestion)}</a>`;
  return {
    data: 'export default ' + JSON.stringify(items) + ';\n',
    suggestions: suggestions.map(suggestionLink).join('\n'),
    fallback: suggestions.map(({ href, title }) => `<li><a href="${escape(href)}">${escape(title)}</a></li>`).join('\n')
  };
}
