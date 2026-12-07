import { journalAdditions } from './journal-additions.mjs';

export const journalArchive = 'https://news.ahouseproject.com/';

export const recentJournalLinks = [
  {
    title: '8192 полосы: павильон Герхарда Рихтера в Дохе',
    date: '2026-12-06', time: '18:25',
    source: journalArchive + '8192-polosy-pavilon-gerharda-rihtera-v-dohe/'
  },
  {
    title: 'Ferrari × Rubelli: от печатной графики к текстильному искусству',
    date: '2026-12-04', time: '16:41',
    source: journalArchive + 'ferrari-h-rubelli-ot-pechatnoj-grafiki-k-tekstilnomu-iskusstvu/'
  },
  {
    title: 'Город как холст: от Булатова до уличного искусства Выксы',
    date: '2026-12-02', time: '18:47',
    source: journalArchive + 'gorod-kak-holst-ot-bulatova-do-ulichnogo-iskusstva-vyksy/'
  }
];

const picture = (file, width, height, alt, credit) => ({
  file: 'media/news/articles/' + file, width, height, alt, credit
});

// The bodies in data/journal are snapshots of the corresponding editorial originals.
export const journalStories = [
  {
    slug: 'bilbao', title: 'Глазами архитектора: музей Гуггенхайма в Бильбао', series: 'Глазами архитектора', date: '2026-11-27', time: '12:05',
    lead: 'Сооснователи бюро .ket Тигран Даниелян и Карен Билян — о форме, свете и пространстве здания Фрэнка Гери.',
    image: {
      ...picture('bilbao-cover.jpg', 1400, 700, 'Титановые объёмы музея Гуггенхайма в Бильбао', 'Личный архив бюро .ket'),
      small: 'media/news/bilbao-640.jpg', smallWidth: 640
    },
    source: journalArchive + 'glazami-arhitektora-muzej-guggenhajma-v-bilbao/',
    next: { slug: 'ges-2', note: "В «ГЭС-2» Саша Ким выстраивает маршрут зрителя с помощью планировки, цвета и зеркальных порталов." }
  },
  {
    slug: 'joser', title: 'Ювелирному дому Joser — 5 лет!', series: 'Дизайн', date: '2026-11-20', time: '14:06',
    lead: 'Булавка, которую Дарья Белякова придумала к пятилетию Joser, повторяет сечение колонны Парфенона.',
    image: picture('joser-cover.jpg', 1440, 720, 'Булавка к пятилетию ювелирного дома Joser', 'Андрей Кирсанов, пресс-служба Joser'),
    source: journalArchive + 'yuvelirnomu-domu-joser-5-let/',
    next: { slug: 'badaevsky-design', note: "Булавка Joser переносит деталь Парфенона в украшение. У предметов для «Бадаевского» другой архитектурный источник — промышленная история места." }
  },
  {
    slug: 'san-siro', title: 'Foster + Partners и MANICA показали замену «Сан-Сиро»', series: 'Архитектура', date: '2026-11-19', time: '18:21',
    lead: 'В проекте Foster + Partners и MANICA трибуны укрыты кровлей, а поле остаётся под открытым небом.',
    image: picture('san-siro-01.jpg', 1440, 810, 'Визуализация Generali Stadium в Милане', 'Пресс-служба Foster + Partners и MANICA'),
    source: journalArchive + 'foster-partners-i-manica-pokazali-zamenu-san-siro/',
    next: { slug: 'tr-warszawa', note: "После проекта стадиона — ещё одно большое общественное здание. У варшавского театра связь с городом задаёт фасад, отражающий площадь." }
  },
  {
    slug: 'catalog', title: 'Алина Крюкова о будущем ярмарки |catalog|', series: 'Интервью', date: '2026-11-17', time: '19:06',
    lead: 'Соосновательница ярмарки Алина Крюкова рассказывает, почему от приглашений перешли к открытому конкурсу.',
    image: picture('catalog-03.jpg', 1440, 960, 'Экспозиция ярмарки |catalog|', 'Архивы пресс-служб'),
    source: journalArchive + 'alina-kryukova-o-budushhem-yarmarki-catalog/',
    next: { slug: 'badaevsky-design', note: "На шестом выпуске |catalog| впервые показали коллекцию для «Бадаевского». Этот материал — о предметах, которые вошли в неё." }
  },
  {
    slug: 'ges-2', title: '«Натюрморт, портрет, пейзаж»: архитектура новой выставки в «ГЭС-2»', series: 'Фотоистория', date: '2026-10-19', time: '11:38',
    lead: 'Архитектор Саша Ким — о лабиринте, отражениях и пространстве выставки «Натюрморт. Портрет. Пейзаж. После жанра».',
    image: picture('ges-2-16.jpg', 1440, 960, 'Пространство выставки «Натюрморт. Портрет. Пейзаж. После жанра» в «ГЭС-2»', 'Вадим Штэйн, Даниил Анненков'),
    source: journalArchive + 'natyurmort-portret-pejzazh-arhitektura-novoj-vystavki-v-ges-2/',
    next: { slug: 'interior-design-30', note: "Ещё один случай, когда пространство и свет становятся частью произведения. На Воробьёвых горах INTERIOR+DESIGN поставил спектакль «Сцена:Дом»." }
  },
  {
    slug: 'dom-a-house', title: 'Новый дом A–House в Большом Афанасьевском переулке, 14', series: 'Архитектура', date: '2026-07-23', time: '14:29',
    lead: 'Как исторический доходный дом стал площадкой для выставок, встреч и клубной программы A–House.',
    image: picture('dom-a-house-cover.jpg', 1400, 700, 'Дом A–House в Большом Афанасьевском переулке', 'Диана Вешкурцева, пресс-служба A–House'),
    source: journalArchive + 'novyj-dom-a-house-v-bolshom-afanasevskom-pereulke/',
    next: { slug: 'dom-predprinimatelya', note: "Как появился другой московский Дом, рассказывают Дарья Белякова и Андрей Завадских." },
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
