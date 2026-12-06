// Презентация A–House, слайд «Первый дом A–House», и архив открытия.
const houseNumber = 20;
const opening = 'В марте 2023 года A–House открылся в палатах князя Андрея Друцкого';

export const firstHouse = {
  title: 'Первый Дом A–House',
  aboutSection: 'principles',
  address: `Москва, Большой Афанасьевский пер., ${houseNumber}`,
  map: 'https://yandex.ru/maps/213/moscow/house/bolshoy_afanasyevskiy_pereulok_20/Z04Ycw5nTEQEQFtvfXt1eXhlbA==/',
  photo: {
    file: '230330000250140015-53791ce8a42a.jpg',
    width: 1680,
    height: 1114,
    alt: 'Гости открытия в зале первого Дома A–House',
    caption: 'Открытие первого Дома, март 2023 года. Из архива A–House'
  },
  opening: {
    path: 'tpost/hf4zfkc051-otkritie-ahouse/',
    summary: `${opening}.`,
    text: `${opening} в Большом Афанасьевском переулке, ${houseNumber}. Это памятник архитектуры XVIII века. Первую выставку посвятили истории здания. В Доме были галерея, лекторий, библиотека, макетная мастерская, гостиная, кафе и бар.`
  },
  festival: {
    path: 'a-fest/2024/',
    text: 'Весной 2024 года Дом стал одной из площадок первого A–Fest. На выставке «Архитектура 1.0» показали книги, фотографии, световые инсталляции, архитектурные макеты и работы ландшафтных бюро. Там же представили справочник A–Index.'
  },
  move: {
    text: 'В июле 2026 года A–House открыл новый Дом в том же переулке, в доме № 14. В палатах, где работал первый Дом, открылась галерея коллекционного дизайна KRASSKY.',
    housePath: 'residents/',
    galleryUrl: 'https://gallery.krassky.ru/contacts'
  }
};
