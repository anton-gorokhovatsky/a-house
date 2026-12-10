import { ambassadors, patrons } from './institution-people.mjs';
import { firstHouse } from './first-house.mjs';

const link = (label, href) => ({ label, href });
const photo = (file, width, height, alt, caption) => ({ file, width, height, alt, caption });
const venuePhoto = (name, height, alt) => ({
  file: `home/${name}-1600.webp`, small: `home/${name}-800.webp`, width: 1600, height, alt,
});
const houseStory = '@@ROOT@@news/dom-a-house/';
const museumProgram = 'https://mmoma.ru/learn/lectures/special_courses/mmoma_x_a-house/description';
// Презентация A–House, слайды «A–House в цифрах и проектах», «A–School» и «A–Media».
const schoolHistory = 'В 2025 году A–School провёл 96 встреч.';
export const pressHistory = 'За 2023–2026 годы вышли 27 газет и 3 книги.';
export const partnershipEmail = 'partners@ahouseproject.com';
const partners = 'mailto:' + partnershipEmail;

export const publicContacts = {
  officeEmail: 'hello@ahouseproject.com',
  telegramChannels: [
    link('A–House', 'https://t.me/ahouseproject'),
    link('A–House On Air', 'https://t.me/ahouseonair'),
    link('A–House Kids', 'https://t.me/ahousekids')
  ]
};

// Присланная папка Дома A–House, серии Дианы Вешкурцевой и Варвары Топленниковой.
const houseCredit = 'Фото Дианы Вешкурцевой';
const housePhotos = {
  facade: venuePhoto('house-facade', 1200, 'Красный фасад Дома A–House с двумя чёрными маркизами'),
  cafe: venuePhoto('house-cafe', 1200, 'Стойка, красные кресла и столики в кафе A–House × Finch'),
  cafePrints: venuePhoto('house-cafe-prints', 1200, 'Столики в кафе у стены с архитектурной графикой'),
  staircase: venuePhoto('house-red-stair', 2133, 'Лестница с тёмными перилами и люстрой в красном пролёте'),
  hall: venuePhoto('house-hall', 1200, 'Длинный стол и ряды стульев вдоль окон в светлом зале'),
  chairs: venuePhoto('house-blue-chairs', 1200, 'Два тёмно-синих кресла в светлой комнате'),
  library: venuePhoto('house-library', 1200, 'Кресла и диваны перед книжными полками в гостиной'),
  books: venuePhoto('house-book-shelves', 1067, 'Книги и небольшие предметы на белых полках библиотеки'),
  table: venuePhoto('house-table-art', 1200, 'Светлый деревянный стол перед картиной с архитектурным сюжетом'),
  roundTable: venuePhoto('house-round-table', 2000, 'Круглый стол с тёмными креслами и зелёными полками на заднем плане'),
  ceramics: venuePhoto('house-ceramics', 2000, 'Белая керамика на зелёных полках'),
  pianoBar: venuePhoto('house-piano-bar', 2000, 'Диваны и столики под мансардными окнами'),
  piano: venuePhoto('house-piano', 2000, 'Чёрное фортепиано и кресло в мансарде'),
};

// Архив Дома предпринимателя. Общий вид — «Пресс-завтрак / dom_predprinimatelya_0009_resized.jpg».
const entrepreneurCredit = 'Фото из архива Дома предпринимателя';
const entrepreneurPhotos = {
  facade: venuePhoto('entrepreneur-courtyard', 1066, 'Кирпичный фасад Дома предпринимателя с высокими окнами со стороны двора'),
  sign: venuePhoto('entrepreneur-sign', 1062, 'Табличка «Дом предпринимателя» на кирпичной стене'),
  cafe: venuePhoto('entrepreneur-cafe', 1067, 'Высокие окна, столики и длинная стойка в Доме предпринимателя'),
  hall: venuePhoto('entrepreneur-hall', 1066, 'Ряды прозрачных стульев под деревянной галереей в зале'),
  staircase: venuePhoto('entrepreneur-stair', 2401, 'Работа в раме на стене деревянной лестницы'),
  workTable: venuePhoto('entrepreneur-work-table', 1067, 'Большой рабочий стол и стеллажи в переговорной'),
  shelves: venuePhoto('entrepreneur-shelves', 1067, 'Два металлических стеллажа с книгами и макетами'),
  lounge: venuePhoto('entrepreneur-lounge', 1067, 'Светлый диван у окна и скамья с круглыми валиками'),
  colourLounge: venuePhoto('entrepreneur-colour-lounge', 1067, 'Светлый диван с цветными подушками и низкий стол'),
  glassRoom: venuePhoto('entrepreneur-glass-room', 1067, 'Переговорная за стеклянными стенами у лестницы'),
  windowSeat: venuePhoto('entrepreneur-window-seat', 1067, 'Два кресла у высокого окна в глубине коридора'),
  meetingArt: venuePhoto('entrepreneur-meeting-art', 1067, 'Длинный стол и картины в светлой переговорной'),
  forum: venuePhoto('entrepreneur-forum', 1073, 'Выступление перед слушателями A–Forum в зале Дома'),
  opening: venuePhoto('entrepreneur-opening', 1067, 'Интерьер Дома в цветном свете во время вечернего открытия'),
};

export const venues = {
  house: {
    name: 'Дом A–House',
    address: 'Москва, Большой Афанасьевский пер., 14',
    map: 'https://yandex.ru/maps/213/moscow/house/bolshoy_afanasyevskiy_pereulok_14/Z04Ycw5nTE0CQFtvfXt1dnxmYA==/',
    hours: '10:00–20:00',
    cafe: { name: 'A–House Cafe × Finch', hours: '9:00–22:00', menu: 'https://finch.moscow/#menu' },
    gallery: { label: 'Фотографии Дома A–House', credit: 'Фото Дианы Вешкурцевой и Варвары Топленниковой', images: Object.values(housePhotos) }
  },
  entrepreneur: {
    name: 'Дом предпринимателя',
    address: 'Москва, Малый Каретный пер., 11, стр. 10',
    map: 'https://yandex.ru/maps/213/moscow/house/maly_karetny_pereulok_11s10/Z04YcAZkTEECQFtvfXt2cHtnYw==/',
    hours: '10:00–21:00',
    cafe: { name: 'Кафе Дома', hours: '9:00–21:00', menu: 'https://dompred.ru/cafe' },
    gallery: { label: 'Фотографии Дома предпринимателя', credit: entrepreneurCredit, images: Object.values(entrepreneurPhotos) }
  }
};

const eventSpacesLabel = 'Пространства для мероприятий';

export const institutionPages = {
  about: {
    title: 'Об A–House',
    lead: 'A–House — платформа по развитию архитектуры, дизайна и городской среды.',
    intro: 'В 2023 году её основала архитектор Дарья Белякова. В Доме A–House проходят выставки и лекции. Команда издаёт книги и журналы об архитектуре и проводит фестиваль A–Fest.',
    photoAfterLead: true,
    photo: photo('0-Zahod-18-03-23-958-8080790b1f50.webp', 1385, 1209, 'Участница встречи склонилась над архитектурным макетом'),
    links: [link(firstHouse.title, '#' + firstHouse.aboutSection), link('Направления A–House', '#directions'), link('Патроны A–House', '#patrons'), link('Вакансии', '#jobs')],
    sections: [
      {
        id: 'figures', title: 'A–House в цифрах',
        // Итоги с 2023 года, опубликованные 15 октября 2026 года: https://t.me/belyakovadaria/1397
        figures: [
          { value: '50 000+', label: 'посетителей Дома' },
          { value: '354', label: 'мероприятия' },
          { value: '23', label: 'выставки' }
        ]
      },
      {
        id: firstHouse.aboutSection, title: firstHouse.title,
        paragraphs: [
          firstHouse.opening.text,
          firstHouse.festival.text,
          firstHouse.move.text
        ],
        photos: [firstHouse.photo],
        links: [
          link('Как открылось первое пространство A–House', '@@ROOT@@' + firstHouse.opening.path),
          link('A–Fest 2024', '@@ROOT@@' + firstHouse.festival.path),
          link('Нынешний Дом A–House', '@@ROOT@@' + firstHouse.move.housePath)
        ]
      },
      {
        id: 'directions', title: 'Направления A–House',
        paragraphs: ['A–House задуман как независимая площадка, где архитекторы, девелоперы, горожане и представители власти могут обсуждать, какой должна быть городская среда. Команда сравнивает свою модель с лондонской Architectural Association, где образование, клуб и публичная культурная программа связаны между собой.'],
        entries: [
          { title: 'A–News', text: 'Медиа об архитектуре, дизайне и культуре. В репортажах и интервью редакция показывает, как меняются городская среда и образ жизни.', href: '@@ROOT@@news/' },
          { title: 'A–Press', text: 'Издательство выпускает книги, газеты и каталоги об архитектуре и культуре. ' + pressHistory, href: '@@ROOT@@press/' },
          { title: 'A–Index', text: 'Профессиональное сообщество и справочник архитектурных бюро, дизайнеров и строительных компаний.', href: '@@ROOT@@a-index/' },
          { title: 'A–Fest', text: 'Городской фестиваль с выставками, экскурсиями и встречами в бюро. После выставок проекты остаются в каталогах A–Press.', href: '@@ROOT@@a-fest/' },
          { title: 'A–Forum', text: 'Деловой форум о гостиничной индустрии. Архитекторы, отельеры и девелоперы обсуждают проектирование и управление гостиницами.', href: '@@ROOT@@a-forum/' },
          { title: 'A–School', text: 'Лекции и встречи с архитекторами, художниками и исследователями города. ' + schoolHistory, href: '@@ROOT@@education/' },
          { title: 'A–Private', text: 'Закрытый клуб A–House для людей, которым важны качество архитектуры, эстетика и развитие городской среды.', href: '@@ROOT@@club/' },
          { title: 'A–Presence', text: 'Создание и управление клубными и культурно-деловыми пространствами. Команда подбирает площадки, готовит их к открытию и ведёт программу.', href: '@@ROOT@@presence/' }
        ]
      },
      {
        id: 'house', title: 'Два Дома в Москве',
        entries: [
          { title: venues.house.name, href: '@@ROOT@@residents/', text: 'В июле 2026 года A–House открыл новую штаб-квартиру в доме № 14 в Большом Афанасьевском переулке. В бывшем доходном доме работают кафе и архитектурная библиотека, проходят выставки, лекции и встречи клуба.', links: [link('Репортаж A–News об открытии Дома', houseStory), link('Дарья Белякова о новом Доме и будущем A–House', 'https://style.rbc.ru/visionaries/6a34d5959a7947f2fbe18abf')] },
          { title: venues.entrepreneur.name, href: '@@ROOT@@dompredprinimatelya/', text: 'В октябре 2026 года A–House и Точка Банк открыли Дом предпринимателя в бывшей котельной в Малом Каретном переулке. Здесь проходят встречи и лекции для предпринимателей.', links: [link('Программа Дома предпринимателя', '@@ROOT@@dompredprinimatelya/#program-house')] }
        ]
      },
      { id: 'film', title: 'Фильм о проекте', video: 'edWgnwrVLQo' },
      { id: 'patrons', title: 'Патроны A–House', people: patrons },
      {
        id: 'jobs', title: 'Работа в A–House', jobs: true,
        links: [link('Вакансии A–House на hh.ru', 'https://hh.ru/employer/9777025')]
      }
    ]
  },
  education: {
    title: 'A–School',
    lead: 'Открытые встречи об архитектуре, современном искусстве и городской среде. Программу в Москве вместе делают A–House и Московский музей современного искусства.',
    intro: 'Дискуссии проходят в Образовательном центре ММОМА в Ермолаевском переулке, 17. Музей публикует расписание и условия участия.',
    photo: photo('DSCF0066-b1071c27e7e6.jpg', 1680, 1120, 'Выступление перед слушателями в светлом зале ММОМА'),
    links: [link('Расписание и условия участия в ММОМА', museumProgram), link('Площадка в Ермолаевском переулке', 'https://mmoma.ru/know/building/ermolaevsky/description')],
    sections: [
      {
        id: 'program', title: 'Масштабы трансформаций',
        paragraphs: [schoolHistory, 'Годовая программа 2026 года «Масштабы трансформаций: замыслы и практика» устроена как движение от дома, в котором живёт человек, к устройству целых территорий. В программе четыре блока.'],
        entries: [
          { title: 'Архитектура обитания', text: 'Жильё и личное пространство человека.' },
          { title: 'Архитектура повседневности', text: 'Среда, с которой горожане взаимодействуют каждый день.' },
          { title: 'Архитектура городской жизни', text: 'Уличная жизнь, инфраструктура и визуальный язык города.' },
          { title: 'Архитектура стратегий', text: 'Градостроительство и решения, которые меняют целые территории.' }
        ],
        links: [link('Дискуссия «Археология будущего»', '@@ROOT@@calendar/archaeology-of-the-future/')]
      },
      {
        id: 'lecturers', title: 'Кто участвует',
        paragraphs: ['Для каждой темы ММОМА и A–House приглашают своих собеседников. Вместе с практикующими архитекторами, дизайнерами и урбанистами выступают художники, историки, социологи, культурологи и аналитики.',
          'Встречи открыты для архитекторов, дизайнеров, исследователей, художников, сотрудников музеев и всех, кому интересен город. Специальная подготовка для участия не требуется.',
          'На дискуссии об эргономике светодизайнер Влад Обласов рассказал о заказчике, который любил читать на ходу. Чтобы тот мог ходить с книгой по длинному коридору, ему подобрали светильник, который крепится к книге.'],
        links: [link('Участники и материалы дискуссии об эргономике', '@@ROOT@@calendar/ergonomics-and-everyday-life/')],
        photos: [photo('DSCF9813-cdf5e0127ba9.jpg', 1680, 1120, 'Участники разговаривают после встречи в ММОМА')]
      }
    ]
  },
  residents: {
    title: 'Дом A–House',
    photoAfterLead: true,
    lead: 'В пятиэтажном Доме в Большом Афанасьевском переулке проходят выставки, лекции и встречи клуба. Здесь работают резиденты, открыты архитектурная библиотека и кафе A–House × Finch.',
    intro: `${venues.house.address}. Часы работы Дома — ${venues.house.hours}, ${venues.house.cafe.name} — ${venues.house.cafe.hours}. Условия входа указаны на странице каждой выставки или встречи.`,
    photo: { ...housePhotos.facade, caption: houseCredit },
    links: [link('Программа Дома', '#program-house'), link('На карте', venues.house.map), link('Резиденты Дома', '#residents'), link(eventSpacesLabel, '@@ROOT@@rent/house/')],
    sections: [
      { id: 'program-house', title: 'Программа Дома A–House', program: 'house', links: [link('Весь календарь A–House', '@@ROOT@@calendar/')] },
      {
        id: 'inside', title: 'Внутри Дома',
        paragraphs: ['Штаб-квартира A–House занимает бывший доходный дом 1895 года. В Салоне на втором этаже проходят выставки, лекции и клубные ужины. Рядом находится Малый кабинет с архитектурными макетами.',
          'На третьем этаже — Гостиная с библиотекой и Большой кабинет. В мансарде устроен пиано-бар T–Private.'],
        photos: [
          { ...housePhotos.library, caption: `Гостиная с библиотекой. ${houseCredit}` },
          { ...housePhotos.hall, caption: `Зал с длинным столом. ${houseCredit}` }
        ],
        links: [link('Как устроен Дом в Большом Афанасьевском', houseStory), link(firstHouse.title, '@@ROOT@@about/#' + firstHouse.aboutSection)]
      },
      {
        id: 'cafe', title: 'A–House Café × Finch',
        paragraphs: ['На первом этаже A–House и Finch открыли кафе вместе с Т–Бизнесом. В зале собрали архитектурную графику и издания A–Press.'],
        photos: [
          photo('DSCF7405_3_02_1-543c3fea4a6b.jpg', 1026, 1240, 'Красные кресла и столики у окна в кафе'),
          photo('DSCF7420_2_02_1-c17dd5533219.jpg', 930, 1240, 'Интерьер кафе со стеллажами и стойкой')
        ],
        links: [link('Меню Finch', venues.house.cafe.menu)]
      },
      {
        id: 'residency', title: 'Резидентство в Доме',
        paragraphs: ['Резиденты проводят в Доме рабочие встречи, презентации и собственные события, участвуют в программе клуба и знакомят другие сообщества со своей работой. Команда A–House подбирает партнёров так, чтобы их интересы и опыт дополняли друг друга.',
          'Команда Дома встречает гостей, готовит площадку и координирует события. Для выступлений есть звуковая аппаратура, микрофоны, проекторы и экраны.'],
        links: [link('Обсудить резидентство с A–House', partners), link('Условия мероприятий на Яндекс Диске', 'https://disk.360.yandex.ru/i/JwBeB7IyVc7stA'), link('Клубные программы', '@@ROOT@@club/'), link('Партнёрство с A–Index', 'https://aindexproject.com/')]
      },
      {
        id: 'residents', title: 'Резиденты',
        links: [
          link('Клуб A–House', '@@ROOT@@club/'), link('РБК Визионеры', 'https://style.rbc.ru/visionaries/'), link('Т–Private', 'https://www.tbank.ru/private/'), link('Т–Бизнес', 'https://www.tbank.ru/business/'), link('Клуб «Основатели»', 'https://osnovateli.org'), link('Mantera Group', 'https://mantera.ru'), link('Ricci', 'https://ricci.ru'), link('restore:', 'https://re-store.ru'), link('Joser', 'https://joserjewellery.com'), link('Archipélago', 'https://archipelago.studio'), link('Ultima Яндекс Go', 'https://ultima.yandex')
        ]
      }
    ]
  },
  presence: {
    title: 'A–Presence',
    photoAfterLead: true,
    lead: 'A–House вместе с партнёрами создаёт общественные пространства и готовит для них культурную программу.',
    intro: 'Название направления происходит от английского presence — «присутствие». Команда участвует в жизни площадки от первых решений о её назначении и визуальном языке до выбора тем для встреч и работы с местным сообществом.',
    photo: photo('DSCF7583_2_02_1-36cb2265833a.png', 1570, 1983, 'Две работы в рамах над небольшим столом в интерьере Дома'),
    links: [link('Места для встреч', '#places')],
    sections: [
      {
        id: 'process', title: 'Как создают новые пространства',
        // Презентация A–House, слайд «A–Presence».
        entries: [
          { title: 'Замысел', text: 'Команда подбирает место, определяет, для кого оно будет работать, и составляет программу и финансовую модель.' },
          { title: 'Проект и стройка', text: 'Разрабатывает архитектуру, интерьер и навигацию, ведёт строительство и комплектацию.' },
          { title: 'Открытие', text: 'Готовит айдентику и сайт, собирает команду, приглашает резидентов и партнёров.' },
          { title: 'Работа площадки', text: 'После открытия команда управляет пространством, проводит события и работает с сообществом.' }
        ]
      },
      {
        id: 'places', title: 'Места для встреч',
        paragraphs: ['В 2023–2026 годах команда реализовала два проекта. A–House называет такие пространства «третьими местами». Они различаются по характеру и программе, их объединяют открытость и внимание к качеству среды.'],
        entries: [
          { title: 'Дом предпринимателя', text: 'Совместный проект A–House и Точка Банка в Москве. В Малом Каретном переулке предприниматели проводят рабочие встречи, знакомятся с коллегами и участвуют в открытой программе.', href: '@@ROOT@@dompredprinimatelya/' },
          { title: 'Дом A–House', text: 'Штаб-квартира в Большом Афанасьевском переулке с архитектурной библиотекой, выставками, клубной программой и пространствами резидентов.', href: '@@ROOT@@residents/' }
        ],
        links: [link('Сотрудничество по городским пространствам', '@@ROOT@@partnership/#rec2309704211')]
      }
    ]
  },
  dompredprinimatelya: {
    title: 'Дом предпринимателя',
    photoAfterLead: true,
    lead: 'A–House и Точка Банк открыли Дом в Малом Каретном переулке для предпринимателей. Здесь можно провести рабочую встречу, прийти на лекцию или открыть собственный цикл событий.',
    intro: `${venues.entrepreneur.address}. Открытую программу может посетить любой желающий. Для этого не требуется быть клиентом Точка Банка или владельцем Ключа от Дома.`,
    photo: photo('DI_09068-2_1-fe7d19b5f983.webp', 3000, 2000, 'Светлый зал Дома предпринимателя с рядами кресел'),
    links: [link('Программа Дома', '#program-house'), link('На карте', venues.entrepreneur.map), link('Резиденты Дома', '#residents'), link(eventSpacesLabel, '@@ROOT@@rent/entrepreneur/')],
    sections: [
      { id: 'program-house', title: 'Программа Дома предпринимателя', program: 'entrepreneur', links: [link('Все встречи и регистрация на сайте Дома', 'https://dompred.ru/events')] },
      {
        id: 'house', title: 'Как устроен Дом',
        entries: [
          { title: 'Пространство', text: 'В Доме можно провести переговоры с партнёром, поработать с командой, устроить стратегическую сессию или мероприятие. Есть места, где можно пообщаться за кофе или посидеть с книгой.' },
          { title: 'Люди', text: 'Предпринимательские клубы и образовательные организации становятся резидентами. Они регулярно собираются в Доме и развивают здесь собственные программы.' },
          { title: 'Программа', text: 'Приглашённые практики разбирают задачи бизнеса, а открытые лекции знакомят гостей с наукой, культурой и историей.' }
        ],
        photos: [
          { ...entrepreneurPhotos.workTable, caption: 'Переговорная' },
          { ...entrepreneurPhotos.cafe, caption: `Столики у окна. ${entrepreneurCredit}` }
        ],
        links: [link('Что даёт Ключ от Дома', 'https://dompred.ru/key'), link('Кафе и меню', venues.entrepreneur.cafe.menu), link('Сайт Дома предпринимателя', 'https://dompred.ru')]
      },
      {
        id: 'residents', title: 'Резиденты Дома',
        entries: [{
          title: 'Международная школа бизнеса «Горки»',
          text: 'Первый образовательный резидент Дома предпринимателя.',
          href: 'https://gorkybusiness.school/'
        }],
        links: [link('Условия резидентства', 'https://dompred.ru/residents')]
      },
      {
        id: 'patrons', title: 'Амбассадоры Дома',
        paragraphs: ['Предприниматели делятся своим опытом, приглашают собеседников и составляют авторские циклы встреч.'], people: ambassadors
      }
    ]
  },
  partnership: {
    title: 'Сотрудничество',
    lead: 'Вместе с партнёрами A–House выпускает издания, проводит события и работает с городскими пространствами. В Доме A–House можно стать резидентом.',
    intro: 'За 2023–2026 годы команда реализовала более 100 совместных проектов.',
    links: [link('Написать о партнерстве', partners)],
    sections: [
      {
        id: 'formats', title: 'Форматы партнёрства',
        formats: [
          {
            id: 'rec2309705331',
            title: 'Книги и газеты',
            text: 'A–Press выпускает книги, каталоги и периодику, а для партнёров готовит газету A–Focus. Тираж газеты или спецвыпуска составляет 3 000–5 000 экземпляров. Для первого номера A–Kids издательство и LEGENDA собрали семейный путеводитель по Петербургу.',
            links: [link('Как выпустить газету A–Focus', '@@ROOT@@press/#a-focus'), link('Как устроен первый номер A–Kids', '@@ROOT@@tpost/svnul2ze71-pervii-vipusk-detskogo-zhurnala-akids-so/')]
          },
          {
            id: 'special-projects',
            title: 'Спецпроекты и мероприятия',
            text: 'С МТС мы запустили архитектурный конкурс, с Ricci подготовили исследование о долголетии, а в пространстве A–House приняли выставку-превью благотворительного аукциона Фонда Cosmoscow.',
            links: [link('Смотреть совместные проекты', '@@ROOT@@special_projects/'), link('Партнёрство на A–Fest', '@@ROOT@@a-fest/#partnership')],
            photo: photo('FET_3390-d880b60fce0a.jpg', 1680, 1120, 'Работы на выставке «Вертиго» в пространстве A–House.', 'Выставка «Вертиго» Фонда Cosmoscow, 2024.')
          },
          {
            id: 'rec2309704211',
            title: 'Городские пространства',
            text: 'Дом предпринимателя в Малом Каретном — совместный проект A–House и Точка Банка. О том, как родился Дом, рассказывают Дарья Белякова и Андрей Завадских.',
            links: [link('История Дома предпринимателя', 'https://news.ahouseproject.com/dom-predprinimatelya-intervyu-dari-belyakovoi-i-andreya-zavadskih/'), link('Как работает A–Presence', '@@ROOT@@presence/')]
          },
          {
            id: 'residency',
            title: 'Резидентство в Доме',
            text: 'Клубы и компании могут проводить встречи и презентации в Доме A–House в Большом Афанасьевском переулке.',
            links: [link('Условия резидентства', '@@ROOT@@residents/#residency')]
          },
          {
            id: 'rent', title: 'Аренда пространств',
            text: 'Для лекции, ужина или рабочей встречи можно выбрать зал в Доме A–House или в Доме предпринимателя.',
            links: [link('Посмотреть залы и выбрать дату', '@@ROOT@@rent/')]
          }
        ]
      }
    ]
  }
};

export function forumPage(edition) {
  const picture = edition.photos[0];
  return {
    title: 'A–Forum',
    event: edition,
    lead: 'Деловой форум A–House о гостиничной индустрии. Архитекторы, отельеры и девелоперы обсуждают, как проектировать гостиницы и управлять ими.',
    photo: { ...picture, file: picture.file.replace(/^media\//, ''), caption: 'Выставочный гостиничный номер A–Room на первом A–Forum' },
    links: [link('Темы первого форума', '#topics'), link('Разговор с Сергеем Чобаном', '#tchoban'), link('Материалы форума', '#materials')],
    sections: [
      {
        id: 'topics', title: 'О чём говорили',
        entries: [
          { title: 'Культура гостеприимства', text: 'Команда A–House разобрала, как изменились гостиницы за пять лет. Сергей Чобан и Дарья Белякова обсудили новые форматы отелей, роль архитектора и применение ИИ.' },
          { title: 'Национальный турпродукт', text: 'Отельеры и представители туристической отрасли обсудили, как гостиницы, курорты и маршруты могут работать вместе и что из международного опыта применимо в России.' },
          { title: 'Экономика отельного бизнеса', text: 'Эксперты Б1 представили обзор рынка, а Алексис Деларофф рассказал о росте и управлении гостиничными компаниями.' }
        ]
      },
      {
        id: 'tchoban', title: 'Архитектура гостеприимства: новые форматы, роль автора и ИИ',
        opening: {
          text: 'Основательница A–House Дарья Белякова и сооснователь бюро СПИЧ Сергей Чобан обсудили, как гости узнают отели одной сети. Чобан вспомнил слова одного из руководителей Hyatt о знакомом запахе в гостиницах сети. На примере Aman Tokyo он объяснил, почему масштаб интерьера трудно передать на фотографии.',
          // Источник фотографии: https://t.me/ahouseonair/287
          photo: photo('a-forum/tchoban-belyakova.jpg', 639, 800, 'Дарья Белякова с микрофоном обращается к Сергею Чобану, сидящему напротив в кресле.', 'Сергей Чобан и Дарья Белякова в Доме предпринимателя. Фото из репортажа A–House On Air')
        },
        // Текст блица из редакционной публикации https://t.me/ahouseonair/288
        entriesTitle: '«Нет ничего хуже, чем слишком большой отель»: блиц с Сергеем Чобаном',
        entriesIntro: 'В завершение беседы Дарья Белякова задала сооснователю бюро СПИЧ Сергею Чобану несколько коротких вопросов о его личных предпочтениях и принципах гостиничной архитектуры.',
        entries: [
          { title: 'Что важнее — архитектура или сервис?', text: '«Я не буду останавливаться в отеле, который мне визуально не нравится», — признается архитектор. По его словам, даже безупречный сервис не способен компенсировать неприятное визуальное впечатление.' },
          { title: 'Лобби или номер?', text: 'И то и другое. В качестве примера идеального лобби Сергей Чобан приводит The Mercer в Нью-Йорке и Bulgari Hotel Milano. Главное — ощущение домашнего тепла: «Как будто оказываешься в гостиной, и тебе не хочется уходить оттуда никуда».' },
          { title: 'В каком городе хотелось бы спроектировать отель?', text: 'Среди любимых городов архитектора — Нью-Йорк, Лондон и Париж. При этом Чобан с иронией замечает, что счастлив, что ничего там не спроектировал и «не испортил».' },
          { title: 'Главный совет девелоперу, который собирается строить отель?', text: 'Прежде всего правильно определить масштаб проекта.\n«Отель должен быть не пустым. Нет ничего хуже, чем слишком большой отель. Слишком маленький — такого не бывает».' }
        ],
        entriesClosing: 'По мнению архитектора, именно соразмерность гостиницы месту и реальному спросу помогает создать ощущение жизни и гостеприимства, а не пустующего пространства.',
        links: [link('Репортаж A–House On Air', 'https://t.me/ahouseonair/285'), link('Блиц и фотографии отелей', 'https://t.me/ahouseonair/288')]
      },
      {
        id: 'exhibition', title: 'Выставка и A–Room',
        paragraphs: [
          'На втором этаже Дома предпринимателя показали проекты гостиниц архитекторов из A–Index. Сервис комплектации «2+2», divan.ru и Archipélago собрали выставочный номер A–Room. В нём можно было увидеть, как мебель, свет и зонирование меняют типовую планировку.'
        ]
      },
      {
        id: 'materials', title: 'Материалы форума',
        entries: [
          { title: 'Газета A–Build', href: '@@ROOT@@press/a-build/', text: 'К форуму A–Press выпустило номер о тех, кто работал над новым Домом A–House в Большом Афанасьевском переулке.' }
        ],
        links: edition.links.map(({ url, label, shortLabel }) => link(shortLabel || label, url))
      }
    ]
  };
}
