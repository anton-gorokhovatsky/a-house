const communityRules = 'https://docs.google.com/document/d/15C1DbOGSc1eqIZH8DskXB4NeqCSpZS-do6JacekIGnQ/edit?tab=t.0';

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
    title: 'Связь и профессиональный профиль',
    fields: [
      { name: 'channel', label: 'Как удобнее связываться с вами?', options: ['Telegram', 'Электронная почта', 'Телефон'] },
      { name: 'email', label: 'Электронная почта', autocomplete: 'email', inputmode: 'email' },
      { name: 'message_time', label: 'Когда вам удобнее получать сообщения?', options: ['Утро', 'День', 'Вечер', 'Без предпочтений'] },
      { name: 'assistant_contact', label: 'Дополнительный контакт помощника' },
      { name: 'profile', label: 'Можно ли представить ваш краткий профессиональный профиль другим участникам A–House?', options: [
        'Да', 'Да, после согласования текста со мной', 'Пока нет'
      ] },
      { name: 'privacy', label: 'Есть ли пожелания по коммуникации или публичности, которые нам важно учитывать?', hint: 'Например, не указывать компанию, должность или отдельные проекты.', long: true }
    ]
  }
];

const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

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
      <option value="">Выберите вариант</option>${choices.map(option => `<option value="${escape(option)}">${escape(option)}</option>`).join('')}
    </select>`
    : long ? `<textarea id="${id}" name="${name}" rows="3" maxlength="1600"${describedBy}></textarea>`
    : `<input id="${id}" name="${name}" type="text" maxlength="200"${autocomplete ? ` autocomplete="${autocomplete}"` : ''}${inputmode ? ` inputmode="${inputmode}"` : ''}${describedBy}>`;
  return `<div class="membership-field"${follows ? ` data-private-other="${follows}" hidden` : ''}><label for="${id}">${escape(label)}</label>${note}${control}</div>${otherField}`;
}

export function renderPrivateActivationForm(settings) {
  const live = Boolean(settings && !settings.test);
  const rulesURL = escape(settings?.rules ?? communityRules);
  const [[,, exampleName], [,, examplePhone]] = privateActivationExample;
  return `<form class="membership-form private-form" method="dialog" autocomplete="${live ? 'on' : 'off'}" data-private-form data-receiver="${escape(settings?.action ?? '')}" data-mode="${live ? 'live' : settings?.test ? 'test' : 'preview'}" aria-labelledby="activation-title">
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
      ${live ? '' : `<button type="button" class="private-example" data-private-example data-example-name="${escape(exampleName)}" data-example-phone="${escape(examplePhone)}" disabled>Подставить пример</button>`}
      <details class="private-extra" data-private-extra>
        <summary><span>Дополнить анкету</span> <small>По желанию</small></summary>
        <p class="private-form-note">Ответы помогут команде учитывать ваши интересы.</p>
        ${questionnaire.map(group => `<fieldset class="private-question-group"><legend>${escape(group.title)}</legend>
          <div class="private-question-fields">${group.fields.map(renderQuestion).join('\n')}</div>
        </fieldset>`).join('\n')}
        <label class="private-choice"><input type="checkbox" name="invitations" value="yes"><span>Хочу получать приглашения и новости A–House по выбранному каналу связи</span></label>
      </details>
      <fieldset class="private-agreements">
        <legend class="screen-reader-only">Подтверждения для активации</legend>
        <div class="private-check">
          <label class="private-choice"><input type="checkbox" name="consent" value="yes" required><span>Даю согласие на обработку персональных данных</span></label>
          ${live ? `<a class="private-document" href="${escape(settings.consent)}" target="_blank" rel="noopener">Текст согласия</a>` : `<details class="private-consent-text">
            <summary><span>Текст согласия</span></summary>
            <p class="private-form-note">При активации карты здесь будет текст согласия.</p>
          </details>`}
        </div>
        <div class="private-check">
          <label class="private-choice"><input type="checkbox" name="rules" value="yes" required><span>Подтверждаю, что прочитал(а) правила сообщества</span></label>
          <a class="private-document" href="${rulesURL}" target="_blank" rel="noopener">Правила сообщества</a>
        </div>
      </fieldset>
    </fieldset>
    <div class="membership-send">
      ${live ? '' : `<p class="private-form-note">${settings?.test ? 'В таблицу попадёт только вымышленная анкета.' : 'Для проверки формы используйте вымышленные данные.'}</p>`}
      <button class="membership-action" type="submit" disabled>${live ? 'Активировать карту' : settings?.test ? 'Отправить тестовую анкету' : 'Посмотреть подтверждение'}</button>
      <p class="membership-result" data-private-result role="status"></p>
      <p class="private-form-note" data-private-draft-note hidden>Черновик сохраняется в этом браузере.</p>
      <noscript><p>Для работы формы включите JavaScript.</p></noscript>
    </div>
    <div class="private-help">
      <a class="private-document" href="@@ROOT@@politic_a-com/" target="_blank" rel="noopener">Политика конфиденциальности</a>
      <a class="private-document" href="mailto:hello@ahouseproject.com">Нужна помощь с картой?</a>
    </div>
  </form>`;
}
