import { journalAdditions } from './journal-additions.mjs';
import { journalListSlug, journalPress, journalRubrics, journalTopicsFor } from './journal-taxonomy.mjs';
import printEditions from './print-editions.json' with { type: 'json' };

const journalArchive = 'https://news.ahouseproject.com/';

const picture = (file, width, height, alt, credit) => ({
  file: 'media/news/articles/' + file, width, height, alt, credit
});

// The bodies in data/journal are snapshots of the corresponding editorial originals.
export const journalStories = [
  {
    slug: 'bilbao', title: 'Глазами архитектора: музей Гуггенхайма в Бильбао', series: 'Глазами архитектора', date: '2026-11-27', time: '12:05',
    rubrics: ['architecture/buildings'],
    lead: 'Сооснователи бюро .ket Тигран Даниелян и Карен Билян — о форме, свете и пространстве здания Фрэнка Гери.',
    image: {
      ...picture('bilbao-cover.jpg', 1400, 700, 'Титановые объёмы музея Гуггенхайма в Бильбао', 'Личный архив бюро .ket'),
      small: 'media/news/bilbao-640.jpg', smallWidth: 640
    },
    source: journalArchive + 'glazami-arhitektora-muzej-guggenhajma-v-bilbao/',
    next: { slug: 'ges-2', note: 'В Бильбао архитекторы описывают, как музей меняется при смене ракурса. В «ГЭС-2» Саша Ким задаёт маршрут зрителя планировкой, цветом и зеркальными порталами.' }
  },
  {
    slug: 'joser', title: 'Ювелирному дому Joser — 5 лет!', series: 'Дизайн', date: '2026-11-20', time: '14:06',
    rubrics: ['design/objects', 'lifestyle/fashion'],
    lead: 'Булавка, которую Дарья Белякова придумала к пятилетию Joser, повторяет сечение колонны Парфенона.',
    image: picture('joser-cover.jpg', 1440, 720, 'Булавка к пятилетию ювелирного дома Joser', 'Андрей Кирсанов, пресс-служба Joser'),
    source: journalArchive + 'yuvelirnomu-domu-joser-5-let/',
    next: { slug: 'badaevsky-design', note: "Булавка Joser переносит деталь Парфенона в украшение. У предметов для «Бадаевского» другой архитектурный источник — промышленная история места." }
  },
  {
    slug: 'san-siro', title: 'Foster + Partners и MANICA показали замену «Сан-Сиро»', series: 'Архитектура', date: '2026-11-19', time: '18:21',
    rubrics: ['architecture/buildings', 'lifestyle/sport'],
    lead: 'В проекте Foster + Partners и MANICA трибуны укрыты кровлей, а поле остаётся под открытым небом.',
    image: picture('san-siro-01.jpg', 1440, 810, 'Визуализация Generali Stadium в Милане', 'Пресс-служба Foster + Partners и MANICA'),
    source: journalArchive + 'foster-partners-i-manica-pokazali-zamenu-san-siro/',
    next: { slug: 'tr-warszawa', note: "После проекта стадиона — ещё одно большое общественное здание. У варшавского театра связь с городом задаёт фасад, отражающий площадь." }
  },
  {
    slug: 'catalog', title: 'Алина Крюкова о будущем ярмарки |catalog|', series: 'Интервью', date: '2026-11-17', time: '19:06',
    rubrics: ['lifestyle/art'],
    lead: 'Соосновательница ярмарки Алина Крюкова рассказывает, почему от приглашений перешли к открытому конкурсу.',
    image: picture('catalog-03.jpg', 1440, 960, 'Экспозиция ярмарки |catalog|', 'Архивы пресс-служб'),
    source: journalArchive + 'alina-kryukova-o-budushhem-yarmarki-catalog/',
    next: { slug: 'badaevsky-design', note: "На шестом выпуске |catalog| впервые показали коллекцию для «Бадаевского». Этот материал — о предметах, которые вошли в неё." }
  },
  {
    slug: 'ges-2', title: '«Натюрморт, портрет, пейзаж»: архитектура новой выставки в «ГЭС-2»', series: 'Фотоистория', date: '2026-10-19', time: '11:38',
    rubrics: ['architecture/exhibitions', 'lifestyle/art'],
    lead: 'Архитектор Саша Ким — о лабиринте, отражениях и пространстве выставки «Натюрморт. Портрет. Пейзаж. После жанра».',
    image: picture('ges-2-16.jpg', 1440, 960, 'Пространство выставки «Натюрморт. Портрет. Пейзаж. После жанра» в «ГЭС-2»', 'Вадим Штэйн, Даниил Анненков'),
    source: journalArchive + 'natyurmort-portret-pejzazh-arhitektura-novoj-vystavki-v-ges-2/',
    next: { slug: 'interior-design-30', note: 'Ещё один случай, когда пространство и свет становятся частью произведения. На Воробьёвых горах INTERIOR+DESIGN показал спектакль «Сцена:Дом» режиссёра Богдана Кочурова.' }
  },
  {
    slug: 'dom-a-house', title: 'Новый дом A–House в Большом Афанасьевском переулке, 14', series: 'Архитектура', date: '2026-07-23', time: '14:29',
    rubrics: ['architecture/buildings', 'architecture/interiors'],
    lead: 'Как исторический доходный дом стал площадкой для выставок, встреч и клубной программы A–House.',
    image: picture('dom-a-house-cover.jpg', 1400, 700, 'Дом A–House в Большом Афанасьевском переулке', 'Диана Вешкурцева, пресс-служба A–House'),
    source: journalArchive + 'novyj-dom-a-house-v-bolshom-afanasevskom-pereulke/',
    next: { slug: 'dom-predprinimatelya', note: "Как появился другой московский Дом, рассказывают Дарья Белякова и Андрей Завадских." },
    visitorLink: { href: '@@ROOT@@#visit', title: 'Адрес и часы Дома A–House' }
  },
  ...journalAdditions
];

const storiesPerPage = 24;
const localSources = new Set(journalStories.map(story => story.source));
if (localSources.size !== journalStories.length) throw new Error('Duplicate source in A–News articles');
const orderedStories = [...journalStories].sort((left, right) =>
  right.date.localeCompare(left.date) || (right.time ?? '').localeCompare(left.time ?? '') || left.source.localeCompare(right.source));
const memberships = new Map(orderedStories.map(story => [story, journalTopicsFor(story)]));
const [feature] = journalStories;
const unfeatured = orderedStories.filter(story => story !== feature);
const latest = unfeatured.slice(0, 3);
const earlier = unfeatured.slice(latest.length);
const journalDescription = 'Онлайн-журнал A–House об архитектуре, дизайне и культуре.';

function pressShareCover(topic) {
  const series = printEditions.find(edition => edition.seriesId === (topic?.id ?? 'a-news'));
  const [issue] = series.issues;
  return issue && { src: `media/print/${issue.id}.jpg`, width: issue.coverWidth, height: issue.coverHeight || 780,
    alt: `Обложка ${series.edition} № ${issue.number}` };
}

function listingRoutes(stories, selection = {}) {
  const { section, topic, view, cover } = selection;
  const firstPageSize = cover ? storiesPerPage - cover.latest.length - 1 : storiesPerPage;
  const total = 1 + Math.max(0, Math.ceil((stories.length - firstPageSize) / storiesPerPage));
  const name = topic?.label ?? section?.label ?? (view === 'chronology' ? 'Публикации по дате' : 'Журнал A–News');
  return Array.from({ length: total }, (_, index) => {
    const number = index + 1;
    const start = index ? firstPageSize + (index - 1) * storiesPerPage : 0;
    const entries = stories.slice(start, start + (index ? storiesPerPage : firstPageSize));
    const empty = section && section !== journalPress && !entries.length;
    let description = journalDescription;
    if (section === journalPress) description = 'Газеты и журналы A–House. Архив выпусков в PDF.';
    if (empty) description = `В рубрике «${name}» пока нет публикаций.`;
    return {
      slug: journalListSlug({ section, topic, view, number }),
      title: (section || view ? `${name} — A–News` : 'Журнал A–News — A–House') + (index ? `, страница ${number}` : ''),
      searchTitle: section ? `${name} в A–News` : name,
      description,
      shareImage: section === journalPress ? pressShareCover(topic) : empty ? null : (cover?.feature ?? entries[0] ?? feature).image,
      unlisted: index > 0 || view === 'chronology' || Boolean(empty),
      journal: true,
      journalListing: { section, topic, view, number, total, stories: entries, cover: index === 0 ? cover : undefined }
    };
  });
}

function rubricRoutes(section, topic) {
  const stories = orderedStories.filter(story => memberships.get(story).some(entry =>
    entry.section === section && (!topic || entry.topic === topic)));
  return listingRoutes(stories, { section, topic });
}

export const journalRoutes = [
  ...listingRoutes(earlier, { cover: { feature, latest } }),
  ...listingRoutes(orderedStories, { view: 'chronology' }),
  ...journalRubrics.flatMap(section => [
    ...rubricRoutes(section), ...section.topics.flatMap(topic => rubricRoutes(section, topic))
  ]),
  ...journalStories.map(story => ({
    slug: 'news/' + story.slug, title: story.title + ' — A–News', description: story.lead,
    journal: story.slug, shareImage: story.image,
    searchTitle: story.title, searchKeywords: story.searchKeywords
  }))
];

if (new Set(journalRoutes.map(route => route.slug)).size !== journalRoutes.length) throw new Error('Duplicate route in A–News');
