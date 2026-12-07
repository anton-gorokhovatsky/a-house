import { typesetPlainText } from './typography.mjs';

const channelQuestion = {
  name: 'channel', label: 'Как с вами связаться?',
  emptyOption: 'Без предпочтений',
  options: ['Телефон', 'Telegram', 'Электронная почта'],
  optionLabels: {
    Telegram: 'В Telegram',
    'Электронная почта': 'По почте',
    Телефон: 'По телефону'
  }
};
const telegramQuestion = { name: 'telegram', label: 'Аккаунт в Telegram', autocomplete: 'off', forChannel: 'Telegram' };
const emailQuestion = {
  name: 'email', label: 'Электронная почта', autocomplete: 'email', inputmode: 'email',
  forChannel: 'Электронная почта'
};
const communicationQuestions = [channelQuestion, telegramQuestion, emailQuestion];
const participantQuestions = [
  { name: 'company', label: 'Компания или проект', autocomplete: 'organization' },
  { name: 'position', label: 'Профессиональная роль', autocomplete: 'organization-title' },
  { name: 'city', label: 'Город', autocomplete: 'address-level2' }
];

const questionnaire = [
  {
    id: 'about',
    title: 'О вас',
    fields: [
      { name: 'referral', label: 'Кто из действующих резидентов или какая компания может за вас поручиться?' },
      { name: 'membership', label: 'Какой формат участия вы рассматриваете?', options: ['A–Patron', 'A–Private', 'Корпоративное участие'] }
    ]
  },
  {
    id: 'profile',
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
    id: 'interests',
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
    id: 'participation',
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
    id: 'contact',
    title: 'Связь',
    fields: [
      channelQuestion,
      emailQuestion,
      { name: 'message_time', label: 'Когда вам удобнее получать сообщения?', options: ['Утро', 'День', 'Вечер', 'Без предпочтений'] },
      { name: 'assistant_contact', label: 'Дополнительный контакт помощника' }
    ]
  },
  {
    id: 'introductions',
    title: 'Знакомство с участниками',
    fields: [
      { name: 'profile', label: 'Можно ли представить ваш краткий профессиональный профиль другим участникам A–House?', options: [
        'Да', 'Да, после согласования текста со мной', 'Пока нет'
      ] },
      { name: 'privacy', label: 'Есть ли пожелания по коммуникации или публичности, которые нам важно учитывать?', hint: 'Например, не указывать компанию, должность или отдельные проекты.', long: true }
    ]
  }
];

const questionGroups = new Map(questionnaire.map(group => [group.id, group]));
const questionOrder = ['interests', 'participation', 'profile', 'contact', 'introductions'];
// Retain previous answers for drafts and retries. Text controls reset with the rest of the form.
const retainedQuestions = questionGroups.get('about').fields;

const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

const messages = {
  tabOnly: 'Ответы доступны, пока эта вкладка открыта.',
  draftUnavailable: 'Браузер не смог сохранить черновик. Оставьте страницу открытой.',
  nameRequired: 'Введите имя и фамилию.',
  phoneRequired: 'Введите номер телефона.',
  phoneInvalid: 'В номере телефона должно быть от 7 до 15 цифр.',
  channelRequired: 'Выберите, куда присылать приглашения и новости.',
  telegramRequired: 'Укажите имя пользователя или ссылку на аккаунт в Telegram.',
  emailRequired: 'Укажите адрес электронной почты.',
  emailInvalid: 'Проверьте адрес электронной почты.',
  agreementsRequired: 'Дайте согласие на обработку персональных данных и примите правила\u00a0участия.',
  consentRequired: 'Дайте согласие на обработку персональных данных.',
  rulesRequired: 'Примите правила\u00a0участия в A–Private.',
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
  ...[...participantQuestions, telegramQuestion, ...questionnaire.flatMap(group => group.fields)].flatMap(field => [
    [field.name, field.label, field.options?.[0] ?? 'Пример ответа'],
    ...(field.other ? [[field.name + '_other', field.label + ' Свой вариант', 'Пример ответа']] : [])
  ]),
  ['invitations', 'Приглашения и новости', 'Да']
];

export function privateActivationSettings(env = process.env) {
  if (!env.A_PRIVATE_FORM_URL?.trim()) {
    if (!env.A_PRIVATE_TEST_FORM_URL?.trim()) return null;
    const action = new URL(env.A_PRIVATE_TEST_FORM_URL);
    if (action.origin !== 'https://script.google.com' || !/^\/macros\/s\/[\w-]+\/exec$/.test(action.pathname) ||
        action.username || action.password || action.search || action.hash) {
      throw new Error('A_PRIVATE_TEST_FORM_URL must be a deployed Google Apps Script web app');
    }
    return { action, test: true };
  }
  function httpsURL(key) {
    if (!env[key]?.trim()) return undefined;
    const url = new URL(env[key]);
    if (url.protocol !== 'https:' || url.username || url.password) {
      throw new Error(key + ' must be a public HTTPS URL without credentials');
    }
    return url;
  }
  const action = httpsURL('A_PRIVATE_FORM_URL');
  const consent = httpsURL('A_PRIVATE_CONSENT_URL');
  const rules = httpsURL('A_PRIVATE_RULES_URL');
  if (action.search || action.hash) throw new Error('A_PRIVATE_FORM_URL must identify a POST handler');
  return { action, consent, rules };
}

function renderQuestion({ name, label, options, optionLabels, emptyOption = 'Не выбрано', multiple, other, long, hint, autocomplete, inputmode, follows, forChannel }) {
  const id = 'private-' + name;
  const error = (name === 'channel' || forChannel)
    ? `<p class="membership-error" id="${id}-error" aria-live="polite"></p>` : '';
  const descriptionIds = [hint && id + '-hint', error && id + '-error'].filter(Boolean).join(' ');
  const describedBy = descriptionIds ? ` aria-describedby="${descriptionIds}"` : '';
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
  const control = choices ? `<div class="form-select"><select id="${id}" name="${name}"${describedBy}>
      <option value="">${escape(typesetPlainText(emptyOption))}</option>${choices.map(option => `<option value="${escape(option)}">${escape(typesetPlainText(optionLabels?.[option] ?? option))}</option>`).join('')}
    </select></div>`
    : long ? `<textarea id="${id}" name="${name}" rows="3" maxlength="1600"${describedBy}></textarea>`
    : `<input id="${id}" name="${name}" type="text" maxlength="200"${autocomplete ? ` autocomplete="${autocomplete}"` : ''}${inputmode ? ` inputmode="${inputmode}"` : ''}${describedBy}>`;
  const visibility = follows ? ` data-private-other="${follows}" hidden`
    : forChannel ? ` data-private-contact="${escape(forChannel)}" hidden` : '';
  return `<div class="membership-field"${visibility}><label for="${id}">${escape(label)}</label>${note}${control}${error}</div>${otherField}`;
}

export function renderPrivateActivationForm(settings) {
  const live = Boolean(settings && !settings.test);
  return `<form class="membership-form private-form" method="dialog" novalidate autocomplete="${live ? 'on' : 'off'}" data-private-form data-receiver="${escape(settings?.action ?? '')}" data-mode="${live ? 'live' : settings?.test ? 'test' : 'preview'}" data-messages="${messageData}" aria-labelledby="activation-title">
    <fieldset class="private-answers" data-private-answers>
      <legend class="screen-reader-only">Анкета A–Private</legend>
      ${retainedQuestions.map(({ name }) => `<input name="${name}" hidden autocomplete="off">`).join('\n')}
      <div class="private-contacts">
        <div class="membership-field">
          <label for="private-name">Имя и фамилия</label>
          <input id="private-name" name="name" maxlength="200" autocapitalize="words" enterkeyhint="next"${live ? ' autocomplete="name"' : ''} required aria-describedby="private-name-error">
          <p class="membership-error" id="private-name-error" aria-live="polite"></p>
        </div>
        <div class="private-communication-fields">
          <div class="membership-field">
            <label for="private-phone">Телефон</label>
            <input id="private-phone" name="phone" type="tel" inputmode="tel" maxlength="48"${live ? ' autocomplete="tel"' : ''} required aria-describedby="private-phone-error">
            <p class="membership-error" id="private-phone-error" aria-live="polite"></p>
          </div>
          ${communicationQuestions.map(renderQuestion).join('\n')}
          <label class="private-choice"><input type="checkbox" name="invitations" value="yes"><span>Хочу получать приглашения и новости&nbsp;A–House</span></label>
        </div>
        <fieldset class="private-contact-options">
          <legend>По желанию</legend>
          <div class="private-contact-fields">
            ${participantQuestions.map(renderQuestion).join('\n')}
          </div>
        </fieldset>
      </div>
      <div class="private-about-you">
        <p class="private-form-note" id="private-extra-intro">Камерный ужин, экскурсия или дискуссия? Расскажите, что вам интересно, и консьерж подскажет, с какой встречи начать. Вопросы по желанию.</p>
        <details class="private-extra" data-private-extra>
          <summary aria-describedby="private-extra-intro"><span class="private-expand">Дополнить анкету</span><span class="private-collapse">Свернуть вопросы</span></summary>
          <div class="private-extra-body">
            <a class="private-skip-questions private-document" href="#private-agreements">К отправке анкеты</a>
            <div class="private-question-groups">
              ${questionOrder.map(id => questionGroups.get(id)).map(group => `<fieldset class="private-question-group"><legend>${escape(group.title)}</legend>
                <div class="private-question-fields">${group.fields.filter(field => !communicationQuestions.includes(field)).map(renderQuestion).join('\n')}</div>
              </fieldset>`).join('\n')}
            </div>
          </div>
        </details>
      </div>
      <fieldset class="private-agreements" id="private-agreements" tabindex="-1"${settings ? ' aria-describedby="private-agreement-note"' : ''}>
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
            <a class="private-document" href="${escape(settings?.rules ?? '@@ROOT@@a-private/rules/')}" data-private-rules>Правила участия в A–Private</a>
          </div>
        </div>
      </fieldset>
    </fieldset>
    <div class="membership-send">
      ${settings ? `<p class="private-form-note" id="private-agreement-note" role="status">${escape(typesetPlainText(messages.agreementsRequired))}</p>` : ''}
      <button class="membership-action" type="submit" aria-describedby="private-next-step" disabled>Отправить анкету</button>
      <p class="private-form-note private-next-step" id="private-next-step">После отправки анкеты с вами свяжется консьерж A–Private и познакомит вас с программой клуба.</p>
      ${settings ? '' : '<p class="private-form-note private-availability">Отправка анкеты пока недоступна.</p>'}
      <p class="membership-result" data-private-result role="status"></p>
      <p class="private-form-note private-draft-note" data-private-draft-note role="status"></p>
      <noscript><p>Для работы формы включите JavaScript.</p></noscript>
    </div>
    <div class="private-help"><a class="private-document" href="mailto:hello@ahouseproject.com" data-private-help>Нужна помощь с картой?</a></div>
  </form>`;
}

export function renderPrivateActivationConfirmation() {
  return `<section class="membership-intro private-confirmation" data-activation-confirmation hidden aria-labelledby="activation-confirmation-title">
      <h1 id="activation-confirmation-title" tabindex="-1">Анкета получена</h1>
      <p class="membership-lead" data-activation-follow-up>Консьерж A–Private свяжется с вами и познакомит с программой клуба.</p>
      <p class="membership-benefits">До встречи в A–House.</p>
      <div class="home-links">
        <a href="@@ROOT@@">Вернуться на сайт A–House</a>
      </div>
    </section>`;
}
