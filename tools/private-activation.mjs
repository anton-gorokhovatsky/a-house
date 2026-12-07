import { typesetPlainText } from './typography.mjs';

const questionnaire = [
  {
    title: 'О вас',
    fields: [
      { name: 'company', label: 'Компания или проект', autocomplete: 'organization' },
      { name: 'position', label: 'Должность или профессиональная роль', autocomplete: 'organization-title' },
      { name: 'city', label: 'Город', autocomplete: 'address-level2' },
      { name: 'telegram', label: 'Аккаунт в Telegram', autocomplete: 'off' },
      { name: 'referral', label: 'Кто из действующих резидентов или какая компания может за вас поручиться?' },
      { name: 'membership', label: 'Какой формат участия вы рассматриваете?', options: ['A–Patron', 'A–Private', 'Корпоративное участие'] }
    ]
  },
  {
    title: 'Профессиональный профиль',
    fields: [
      { name: 'sectors', label: 'В какой сфере вы работаете?', multiple: true, other: true, options: [
        'Архитектура и проектирование', 'Девелопмент и строительство', 'Недвижимость и инвестиции',
        'Дизайн и предметная среда', 'Искусство и культура', 'Медиа и коммуникации',
        'Технологии и инновации', 'Финансы и консалтинг', 'Образование'
      ] },
      { name: 'main_role', label: 'Какова ваша основная роль?', other: true, options: [
        'Собственник или основатель', 'Руководитель компании или направления', 'Специалист или эксперт',
        'Инвестор', 'Представитель культурной или образовательной институции'
      ] },
      { name: 'work', label: 'Кратко расскажите о своей работе', hint: 'Компания, ключевые направления и ваша зона ответственности.', long: true },
      { name: 'work_connection', label: 'Как ваша работа связана с архитектурой, дизайном, культурой или развитием городской среды?', long: true },
      { name: 'motivation', label: 'Расскажите, что именно привлекло вас в A–House', long: true },
      { name: 'result', label: 'Какой проект или профессиональный результат последних лет вы считаете важным?', long: true }
    ]
  },
  {
    title: 'Интерес к A–House и программе',
    fields: [
      { name: 'interests', label: 'Что привлекло вас в A–House?', multiple: true, other: true, options: [
        'Профессиональное сообщество', 'Программа встреч и событий', 'Архитектура, дизайн и городская среда',
        'Культура и искусство', 'Новые профессиональные знакомства', 'Образовательные форматы', 'Семейная программа'
      ] },
      { name: 'topics', label: 'Какие темы вам особенно интересны?', hint: 'Например, архитектура, девелопмент, город, культура, искусство, технологии, предпринимательство или инвестиции.', long: true },
      { name: 'formats', label: 'Какие форматы вам подходят?', multiple: true, other: true, options: [
        'Камерные завтраки и ужины', 'Дискуссии и профессиональные встречи', 'Лекции и образовательные программы',
        'Экскурсии и посещение объектов', 'Превью выставок и культурные события', 'Семейные мероприятия',
        'Международные поездки и посещение биеннале'
      ] },
      { name: 'frequency', label: 'Как часто вы предположительно готовы участвовать?', options: [
        'Несколько раз в месяц', 'Примерно раз в месяц', 'Несколько раз в год', 'Пока не могу оценить'
      ] },
      { name: 'value', label: 'Что сделало бы год участия в A–House ценным для вас?', hint: 'Например, регулярные встречи с профессиональным кругом, новые идеи для работы, доступ к экспертам, знакомство с проектами или культурная программа.', long: true },
      { name: 'connections', label: 'С какими профессиональными сферами вам было бы интересно общаться?', long: true }
    ]
  },
  {
    title: 'Участие в сообществе',
    fields: [
      { name: 'participation', label: 'В каком качестве вам было бы интересно участвовать?', multiple: true, other: true, options: [
        'Посещать события', 'Делиться опытом или экспертизой', 'Выступать или участвовать в дискуссии',
        'Предложить тему или проект', 'Знакомить участников друг с другом',
        'Участвовать в образовательных, культурных или городских проектах', 'Пока хочу присмотреться к программе'
      ] },
      { name: 'proposals', label: 'Есть ли темы или проекты, к которым вам хотелось бы привлечь внимание сообщества?', long: true }
    ]
  },
  {
    title: 'Связь',
    fields: [
      { name: 'channel', label: 'Как удобнее связываться с вами?', options: ['Telegram', 'Электронная почта', 'Телефон'] },
      { name: 'email', label: 'Электронная почта', autocomplete: 'email', inputmode: 'email' },
      { name: 'message_time', label: 'Когда вам удобнее получать сообщения?', options: ['Утро', 'День', 'Вечер', 'Без предпочтений'] },
      { name: 'assistant_contact', label: 'Дополнительный контакт помощника' }
    ]
  },
  {
    title: 'Знакомство с участниками',
    fields: [
      { name: 'profile', label: 'Можно ли представить ваш краткий профессиональный профиль другим участникам A–House?', options: [
        'Да', 'Да, после согласования текста со мной', 'Пока нет'
      ] },
      { name: 'privacy', label: 'Есть ли пожелания по коммуникации или публичности, которые нам важно учитывать?', hint: 'Например, не указывать компанию, должность или отдельные проекты.', long: true }
    ]
  }
];

const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

const messages = {
  tabOnly: 'Ответы доступны, пока эта вкладка открыта.',
  draftUnavailable: 'Браузер не смог сохранить черновик. Оставьте страницу открытой.',
  nameRequired: 'Введите имя и фамилию.',
  phoneInvalid: 'Проверьте номер телефона и попробуйте ещё раз.',
  sending: 'Отправляем анкету…',
  conflictingDraft: 'Анкета изменилась в другой вкладке. Ваши ответы остались в форме. Чтобы записать их, отправьте анкету ещё раз.',
  sendingFailed: 'Отправку не удалось подтвердить. Ответы остались в форме. Попробуйте ещё раз.',
  supportReference: 'Номер анкеты для поддержки —'
};
const messageData = escape(JSON.stringify(Object.fromEntries(
  Object.entries(messages).map(([key, text]) => [key, typesetPlainText(text)])
)));

export const privateActivationExample = [
  ['name', 'Имя и фамилия', 'Мария Примерова'],
  ['phone', 'Телефон', '+7 000 000-00-00'],
  ['consent', 'Согласие на обработку данных', 'Да'],
  ['rules', 'Правила сообщества прочитаны', 'Да'],
  ...questionnaire.flatMap(group => group.fields.flatMap(field => [
    [field.name, field.label, field.options?.[0] ?? 'Пример ответа'],
    ...(field.other ? [[field.name + '_other', field.label + ' Свой вариант', 'Пример ответа']] : [])
  ])),
  ['invitations', 'Приглашения и новости', 'Да']
];

export function privateActivationSettings(env = process.env) {
  const keys = ['A_PRIVATE_FORM_URL', 'A_PRIVATE_CONSENT_URL', 'A_PRIVATE_RULES_URL'];
  if (!keys.every(key => env[key]?.trim())) {
    if (!env.A_PRIVATE_TEST_FORM_URL?.trim()) return null;
    const action = new URL(env.A_PRIVATE_TEST_FORM_URL);
    if (action.origin !== 'https://script.google.com' || !/^\/macros\/s\/[\w-]+\/exec$/.test(action.pathname) ||
        action.username || action.password || action.search || action.hash) {
      throw new Error('A_PRIVATE_TEST_FORM_URL must be a deployed Google Apps Script web app');
    }
    return { action, test: true };
  }
  const [action, consent, rules] = keys.map(key => {
    const url = new URL(env[key]);
    if (url.protocol !== 'https:' || url.username || url.password) {
      throw new Error(key + ' must be a public HTTPS URL without credentials');
    }
    return url;
  });
  if (action.search || action.hash) throw new Error('A_PRIVATE_FORM_URL must identify a POST handler');
  return { action, consent, rules };
}

function renderQuestion({ name, label, options, multiple, other, long, hint, autocomplete, inputmode, follows }) {
  const id = 'private-' + name;
  const describedBy = hint ? ' aria-describedby="' + id + '-hint"' : '';
  const note = hint ? `<p class="membership-hint" id="${id}-hint">${escape(hint)}</p>` : '';
  const choices = other ? [...options, 'Другое'] : options;
  const otherField = other ? renderQuestion({ name: name + '_other', label: 'Ваш вариант', follows: name }) : '';
  if (multiple) {
    return `<fieldset class="private-options"><legend>${escape(label)}</legend>
      <div class="private-choices">${choices.map(option => `<label class="private-choice">
        <input type="checkbox" name="${name}" value="${escape(option)}"><span>${escape(option)}</span>
      </label>`).join('')}</div>${otherField}
    </fieldset>`;
  }
  const control = choices ? `<select id="${id}" name="${name}">
      <option value="">${typesetPlainText('Не выбрано')}</option>${choices.map(option => `<option value="${escape(option)}">${escape(typesetPlainText(option))}</option>`).join('')}
    </select>`
    : long ? `<textarea id="${id}" name="${name}" rows="3" maxlength="1600"${describedBy}></textarea>`
    : `<input id="${id}" name="${name}" type="text" maxlength="200"${autocomplete ? ` autocomplete="${autocomplete}"` : ''}${inputmode ? ` inputmode="${inputmode}"` : ''}${describedBy}>`;
  return `<div class="membership-field"${follows ? ` data-private-other="${follows}" hidden` : ''}><label for="${id}">${escape(label)}</label>${control}${note}</div>${otherField}`;
}

export function renderPrivateActivationForm(settings) {
  const live = Boolean(settings && !settings.test);
  return `<form class="membership-form private-form" method="dialog" autocomplete="${live ? 'on' : 'off'}" data-private-form data-receiver="${escape(settings?.action ?? '')}" data-mode="${live ? 'live' : settings?.test ? 'test' : 'preview'}" data-messages="${messageData}" aria-labelledby="activation-title">
    <fieldset class="private-answers" data-private-answers>
      <legend class="screen-reader-only">Анкета A–Private</legend>
      <div class="private-contacts">
        <div class="membership-field">
          <label for="private-name">Имя и фамилия</label>
          <input id="private-name" name="name" maxlength="200" autocapitalize="words" enterkeyhint="next"${live ? ' autocomplete="name"' : ''} required>
        </div>
        <div class="membership-field">
          <label for="private-phone">Телефон</label>
          <input id="private-phone" name="phone" type="tel" inputmode="tel" maxlength="48"${live ? ' autocomplete="tel"' : ''} required>
        </div>
      </div>
      <div class="private-about-you">
        <p class="private-form-note">Камерный ужин, экскурсия или разговор о вашем проекте? Расскажите, чем занимаетесь и как хотели бы участвовать в клубе. По ответам консьержу будет проще подсказать, с какой встречи начать.</p>
        <details class="private-extra" data-private-extra>
          <summary><span class="private-expand"><span class="private-disclosure-label">Дополнить анкету</span> <span class="membership-optional">По желанию</span></span><span class="private-collapse private-disclosure-label">Свернуть вопросы</span></summary>
          ${questionnaire.map(group => `<fieldset class="private-question-group"><legend>${escape(group.title)}</legend>
            <div class="private-question-fields">${group.fields.map(renderQuestion).join('\n')}</div>
          </fieldset>`).join('\n')}
          <label class="private-choice"><input type="checkbox" name="invitations" value="yes"><span>Хочу получать приглашения и новости A–House по выбранному каналу связи</span></label>
        </details>
      </div>
      <fieldset class="private-agreements">
        <legend class="screen-reader-only">Подтверждения для активации</legend>
        <div class="private-check">
          <label class="private-choice"><input type="checkbox" name="consent" value="yes" required><span>Даю согласие на обработку персональных данных</span></label>
          <div class="private-documents">
            <a class="private-document" href="${escape(settings?.consent ?? '@@ROOT@@agreement/#personal-data')}" target="_blank" rel="noopener">${live ? 'Текст согласия' : 'Условия обработки данных'}</a>
            <a class="private-document" href="@@ROOT@@politic_a-com/" target="_blank" rel="noopener">Политика конфиденциальности</a>
          </div>
        </div>
        <div class="private-check">
          <label class="private-choice"><input type="checkbox" name="rules" value="yes" required><span>Принимаю правила участия в A–Private</span></label>
          <div class="private-documents">
            <a class="private-document" href="${escape(settings?.rules ?? '@@ROOT@@media/a-private/participation-rules.pdf')}" data-private-rules target="_blank" rel="noopener">Правила участия в A–Private${live ? '' : ' (PDF)'}</a>
          </div>
        </div>
      </fieldset>
    </fieldset>
    <div class="membership-send">
      <button class="membership-action" type="submit" aria-describedby="private-next-step" disabled>Отправить анкету</button>
      <p class="private-form-note private-next-step" id="private-next-step">После ${live ? 'отправки анкеты' : 'активации карты'} с вами свяжется консьерж A–Private и познакомит вас с программой клуба.</p>
      ${settings ? '' : '<p class="private-form-note private-availability">Отправка анкеты пока недоступна.</p>'}
      <p class="membership-result" data-private-result role="status"></p>
      <p class="private-form-note" data-private-draft-note hidden></p>
      <noscript><p>Для работы формы включите JavaScript.</p></noscript>
    </div>
    <div class="private-help"><a class="private-document" href="mailto:hello@ahouseproject.com" data-private-help>Нужна помощь с картой?</a></div>
  </form>`;
}

export function renderPrivateActivationConfirmation(settings) {
  const live = Boolean(settings && !settings.test);
  const title = live ? 'Ваша карта A–Private активиро&shy;вана.' : 'Анкета получена';
  const followUpStart = live ? 'Консьерж' : 'После активации карты консьерж';

  return `<section class="membership-intro private-confirmation" data-activation-confirmation hidden aria-labelledby="activation-confirmation-title">
      <h1 id="activation-confirmation-title" tabindex="-1">${title}</h1>
      <p class="membership-lead" data-activation-follow-up>${followUpStart} A–Private свяжется с вами, познакомит с программой клуба и поможет с первыми шагами.</p>
      <p class="membership-benefits">До встречи в A–House.</p>
      <div class="home-links">
        <a href="@@ROOT@@">Вернуться на сайт A–House</a>
        ${settings?.test ? '<a href="@@ROOT@@a-private/activate/">Вернуться к анкете</a>' : ''}
      </div>
    </section>`;
}
