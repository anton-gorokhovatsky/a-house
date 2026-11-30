const screenOnStand = 'Телевизор 50″ на мобильной стойке, HDMI и USB-C, колонка «Яндекс Станция».';
const wallScreen = 'Телевизор 50″ на поворотном кронштейне, HDMI и USB-C, колонка «Яндекс Станция».';
const videoCall = 'Экран 27″ со встроенной камерой и спикерфон для видеозвонков.';

export const entrepreneurRental = {
  id: 'entrepreneur',
  email: 'event@dom-pred.ru',
  intro: 'Два лектория для выступлений и восемь переговорных для рабочих встреч.',
  seating: 'На фотографиях лекториев стулья стоят рядами. Если нужна другая расстановка, укажите её в запросе. Менеджер уточнит, сколько гостей поместится.',
  services: 'В каждом помещении есть кондиционер, в переговорных — кнопка вызова администратора. Кофе-брейк и кейтеринг для переговорной заказывают отдельно.',
  booking: 'Менеджер письменно согласует с вами дату и формат встречи. По подтверждённой заявке Дом выставит счёт. Бронь действует после поступления оплаты и подтверждения администратора.',
  rules: [
    { label: 'Условия бронирования и проведения мероприятий', href: 'https://dompred.ru/legal/offer' },
    { label: 'Контакты Дома предпринимателя', href: 'https://dompred.ru/contacts' }
  ],
  rooms: [
    {
      id: 'stroganovs', title: 'Зал Строгановых', capacity: 90,
      summary: 'Лекторий на первом этаже. Для дискуссий у экрана есть два дивана и два кресла.',
      equipment: 'Телевизор 85″ на мобильной стойке, звуковая система, микрофоны, кликер для презентаций и мобильный бар.',
      photo: { file: 'rental/dompred/stroganovs.webp', width: 1280, height: 854, alt: 'Ряды прозрачных стульев обращены к экрану и креслам у высоких окон' },
      source: 'https://dompred.ru/spaces/stroganovs'
    },
    {
      id: 'mamontov', title: 'Зал Мамонтова', capacity: 40,
      summary: 'Лекторий на втором этаже. Для разговора со спикерами есть два кресла и журнальный столик.',
      equipment: 'Телевизор 75″ на мобильной стойке, звуковая система, микрофоны и кликер. Маркерная доска или флипчарт — по запросу.',
      photo: { file: 'rental/dompred/mamontov.webp', width: 1280, height: 853, alt: 'Прозрачные стулья стоят рядами по обе стороны от прохода, за ними три высоких окна' },
      source: 'https://dompred.ru/spaces/mamontov'
    },
    {
      id: 'prohorovu', title: 'Прохоровы', capacity: 10,
      summary: 'Переговорная на втором этаже с общим столом длиной больше четырёх метров. К встрече можно подключить коллег по видео.',
      equipment: 'Телевизор Haier 65″, комплект для видеоконференций Fanvil CA400 Lite, кабель HDMI, переходник USB-C и колонка «Яндекс Станция».',
      photo: { file: 'rental/dompred/prohorovu.webp', width: 1280, height: 853, alt: 'Длинный деревянный стол у окна, тёмные стулья и цветная картина на дальней стене' },
      source: 'https://dompred.ru/spaces/prohorovu'
    },
    {
      id: 'einemandheuss', title: 'Эйнем и Гейс', capacity: 8,
      summary: 'Вытянутая переговорная на первом этаже. Стулья стоят по обе стороны тёмного стола, экран — у его торца.',
      equipment: screenOnStand,
      photo: { file: 'rental/dompred/einemandheuss.webp', width: 1280, height: 853, alt: 'Тёмный стол с креслами по обеим сторонам, за столом экран на фоне окна' },
      source: 'https://dompred.ru/spaces/einemandheuss'
    },
    {
      id: 'ambassadors', title: 'Амбассадоры предпринимательства', capacity: 8,
      summary: 'Переговорная на первом этаже со столом длиной почти три метра. Экран на стойке можно развернуть к участникам.',
      equipment: screenOnStand,
      photo: { file: 'rental/dompred/ambassadors.webp', width: 1280, height: 1019, alt: 'Светлый прямоугольный стол и тёмные кресла перед окном с жалюзи, справа экран' },
      source: 'https://dompred.ru/spaces/ambassadors'
    },
    {
      id: 'bahrushinu', title: 'Бахрушины', capacity: 6,
      summary: 'Переговорная на первом этаже с деревянным столом длиной 2,2 метра.',
      equipment: wallScreen,
      photo: { file: 'rental/dompred/bahrushinu.webp', width: 853, height: 1280, alt: 'Экран на деревянной стене за столом, вдоль стола — стулья с тёмными спинками' },
      source: 'https://dompred.ru/spaces/bahrushinu'
    },
    {
      id: 'ryabushinckie', title: 'Рябушинские', capacity: 5,
      summary: 'Переговорная на первом этаже. Стол у окна подходит для встречи небольшой команды.',
      equipment: wallScreen,
      photo: { file: 'rental/dompred/ryabushinckie.webp', width: 1280, height: 853, alt: 'Деревянный стол вдоль высокого окна, экран закреплён на торцевой стене' },
      source: 'https://dompred.ru/spaces/ryabushinckie'
    },
    {
      id: 'maraeva', title: 'Мараева', capacity: 3,
      summary: 'Круглый стол, кресло и два стула в небольшой переговорной на первом этаже.',
      equipment: videoCall,
      photo: { file: 'rental/dompred/maraeva.webp', width: 1013, height: 1280, alt: 'Розовое кресло и маленький круглый стол за стеклянной перегородкой в чёрной раме' },
      source: 'https://dompred.ru/spaces/maraeva'
    },
    {
      id: 'sutin', title: 'Сытин', capacity: 3,
      summary: 'Небольшая переговорная на втором этаже с круглым столиком у окна.',
      equipment: videoCall,
      photo: { file: 'rental/dompred/sutin.webp', width: 1280, height: 854, alt: 'Вид через дверной проём на светлые кресла и круглый столик у окна' },
      source: 'https://dompred.ru/spaces/sutin'
    },
    {
      id: 'firsanova', title: 'Фирсанова', capacity: 3,
      summary: 'Камерная переговорная со стеклянными стенами и креслами вокруг низкого столика.',
      equipment: videoCall,
      photo: { file: 'rental/dompred/firsanova.webp', width: 1013, height: 1280, alt: 'За стеклянными стенами переговорной видны светлые кресла и столик на круглой опоре' },
      source: 'https://dompred.ru/spaces/firsanova'
    }
  ]
};
