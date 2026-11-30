import { journalAdditions } from './journal-additions.mjs';

export const journalArchive = 'https://news.ahouseproject.com/';

const picture = (file, width, height, alt, credit) => ({
  file: 'media/news/articles/' + file, width, height, alt, credit
});

// The bodies in data/journal are snapshots of the corresponding editorial originals.
export const journalStories = [
  {
    slug: 'bilbao', title: 'Глазами архитектора: музей Гуггенхайма в Бильбао', series: 'Глазами архитектора', date: '2026-11-27',
    lead: 'Сооснователи бюро .ket Тигран Даниелян и Карен Билян — о форме, свете и пространстве здания Фрэнка Гери.',
    image: {
      ...picture('bilbao-cover.jpg', 1400, 700, 'Титановые объёмы музея Гуггенхайма в Бильбао', 'Личный архив бюро .ket'),
      small: 'media/news/bilbao-640.jpg', smallWidth: 640
    },
    source: journalArchive + 'glazami-arhitektora-muzej-guggenhajma-v-bilbao/',
    separateCover: true, related: ['ges-2', 'san-siro']
  },
  {
    slug: 'joser', title: 'Ювелирному дому Joser — 5 лет!', series: 'Дизайн', date: '2026-11-20',
    lead: 'Булавка, которую Дарья Белякова придумала к пятилетию Joser, повторяет сечение колонны Парфенона.',
    image: picture('joser-cover.jpg', 1440, 720, 'Булавка к пятилетию ювелирного дома Joser', 'Андрей Кирсанов, пресс-служба Joser'),
    source: journalArchive + 'yuvelirnomu-domu-joser-5-let/',
    separateCover: true, related: ['catalog', 'dom-a-house']
  },
  {
    slug: 'san-siro', title: 'Foster + Partners и MANICA показали замену «Сан-Сиро»', series: 'Архитектура', date: '2026-11-19',
    lead: 'В проекте Foster + Partners и MANICA трибуны укрыты кровлей, а поле остаётся под открытым небом.',
    image: picture('san-siro-01.jpg', 1440, 810, 'Визуализация Generali Stadium в Милане', 'Пресс-служба Foster + Partners и MANICA'),
    source: journalArchive + 'foster-partners-i-manica-pokazali-zamenu-san-siro/',
    related: ['bilbao', 'dom-a-house']
  },
  {
    slug: 'catalog', title: 'Алина Крюкова о будущем ярмарки |catalog|', series: 'Интервью', date: '2026-11-17',
    lead: 'Соосновательница ярмарки Алина Крюкова рассказывает, почему от приглашений перешли к открытому конкурсу.',
    image: picture('catalog-03.jpg', 1440, 960, 'Экспозиция ярмарки |catalog|', 'Архивы пресс-служб'),
    source: journalArchive + 'alina-kryukova-o-budushhem-yarmarki-catalog/',
    related: ['ges-2', 'joser']
  },
  {
    slug: 'ges-2', title: '«Натюрморт, портрет, пейзаж»: архитектура новой выставки в «ГЭС-2»', series: 'Фотоистория', date: '2026-10-19',
    lead: 'Архитектор Саша Ким — о лабиринте, отражениях и пространстве выставки «Натюрморт. Портрет. Пейзаж. После жанра».',
    image: picture('ges-2-16.jpg', 1440, 960, 'Пространство выставки «Натюрморт. Портрет. Пейзаж. После жанра» в «ГЭС-2»', 'Вадим Штэйн, Даниил Анненков'),
    source: journalArchive + 'natyurmort-portret-pejzazh-arhitektura-novoj-vystavki-v-ges-2/',
    related: ['bilbao', 'catalog']
  },
  {
    slug: 'dom-a-house', title: 'Новый дом A–House в Большом Афанасьевском переулке, 14', series: 'Архитектура', date: '2026-07-23',
    lead: 'Как исторический доходный дом стал площадкой для выставок, встреч и клубной программы A–House.',
    image: picture('dom-a-house-cover.jpg', 1400, 700, 'Дом A–House в Большом Афанасьевском переулке', 'Диана Вешкурцева, пресс-служба A–House'),
    source: journalArchive + 'novyj-dom-a-house-v-bolshom-afanasevskom-pereulke/',
    separateCover: true, related: ['bilbao', 'ges-2'],
    visitorLink: { href: '@@ROOT@@#visit', title: 'Адрес и часы Дома A–House' }
  },
  ...journalAdditions
];

export const journalRoutes = [
  { slug: 'news', title: 'Журнал A–News — A–House', description: 'Онлайн-журнал A–House об архитектуре, дизайне и культуре.', journal: true },
  ...journalStories.map(story => ({
    slug: 'news/' + story.slug, title: story.title + ' — A–News', description: story.lead,
    journal: story.slug, shareImage: story.image.file,
    searchTitle: story.title, searchKeywords: story.searchKeywords
  }))
];
