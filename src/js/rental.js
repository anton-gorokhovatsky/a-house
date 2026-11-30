import { moscowDay } from './schedule-dates.js';

const form = document.getElementById('rental-form');
const { space, date, start, end, guests, format } = form.elements;
const calendar = form.querySelector('[data-rental-calendar]');
const month = calendar.querySelector('#rental-month');
const days = calendar.querySelector('[data-month-days]');
const prev = calendar.querySelector('[data-month-prev]');
const next = calendar.querySelector('[data-month-next]');
const draft = document.querySelector('[data-rental-draft]');
const mail = draft.querySelector('[data-draft-link]');
const spaceNote = document.getElementById('rental-space-note');
const fields = [space, date, start, end, guests, format];
const monthName = new Intl.DateTimeFormat('ru-RU', { month: 'long', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'full', timeZone: 'UTC' });
const moscowClock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Moscow' });
const lastDate = '9999-12-31';
const dayDate = iso => new Date(iso + 'T12:00:00Z');
const dateLabel = iso => iso.split('-').reverse().join('.');
let cursor;
let renderedToday;

function parseDate(value) {
  const text = value.trim();
  let iso = text;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const parts = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(text)
      ?? /^(\d{2})(\d{2})(\d{4})$/.exec(text);
    if (!parts) return '';
    const [, day, month, year] = parts;
    iso = year + '-' + month.padStart(2, '0') + '-' + day.padStart(2, '0');
  }
  const day = dayDate(iso);
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === iso ? iso : '';
}

function withinBounds(day, today) {
  if (day < dayDate(today)) return today;
  if (day > dayDate(lastDate)) return lastDate;
  return day.toISOString().slice(0, 10);
}

function changeMonth(iso, offset) {
  const target = dayDate(iso);
  const day = target.getUTCDate();
  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() + offset + 1, 0);
  target.setUTCDate(Math.min(day, target.getUTCDate()));
  return target;
}

function showMonth(target, focusDay = false) {
  const today = moscowDay();
  const selected = parseDate(date.value);
  renderedToday = today;
  cursor = withinBounds(target, today);
  const prefix = cursor.slice(0, 7);
  const firstOfMonth = dayDate(prefix + '-01');
  const lastOfMonth = new Date(firstOfMonth);
  lastOfMonth.setUTCMonth(lastOfMonth.getUTCMonth() + 1, 0);
  const label = monthName.format(firstOfMonth);
  const heading = label[0].toLocaleUpperCase('ru') + label.slice(1) + ' ' + firstOfMonth.getUTCFullYear();
  if (month.textContent !== heading) month.textContent = heading;
  prev.disabled = prefix <= today.slice(0, 7);
  next.disabled = prefix >= lastDate.slice(0, 7);

  const cells = document.createDocumentFragment();
  const offset = (firstOfMonth.getUTCDay() + 6) % 7;
  for (let i = 0; i < offset; i++) {
    const blank = document.createElement('span');
    blank.setAttribute('aria-hidden', 'true');
    cells.append(blank);
  }
  for (let number = 1; number <= lastOfMonth.getUTCDate(); number++) {
    const iso = prefix + '-' + String(number).padStart(2, '0');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.day = iso;
    button.textContent = String(number);
    button.disabled = iso < today || iso > lastDate;
    button.tabIndex = iso === cursor ? 0 : -1;
    button.setAttribute('aria-label', longDate.format(dayDate(iso)));
    button.setAttribute('aria-pressed', String(!button.disabled && iso === selected));
    if (iso === today) button.setAttribute('aria-current', 'date');
    cells.append(button);
  }
  days.replaceChildren(cells);
  if (focusDay) days.querySelector('[tabindex="0"]').focus();
}

for (const [button, offset] of [[prev, -1], [next, 1]]) {
  button.addEventListener('click', () => {
    const hadFocus = document.activeElement === button;
    showMonth(changeMonth(cursor, offset));
    if (button.disabled && hadFocus) days.querySelector('[tabindex="0"]').focus();
  });
}

days.addEventListener('click', event => {
  const iso = event.target.closest('button')?.dataset.day;
  if (!iso) return;
  if (iso < moscowDay()) { showMonth(dayDate(iso), true); return; }
  date.value = dateLabel(iso);
  date.dispatchEvent(new Event('input', { bubbles: true }));
  days.querySelector('[tabindex="0"]').focus({ preventScroll: true });
});

days.addEventListener('keydown', event => {
  const iso = event.target.closest('button')?.dataset.day;
  if (!iso || event.altKey || event.ctrlKey || event.metaKey) return;
  let target = dayDate(iso);
  const weekday = (target.getUTCDay() + 6) % 7;
  const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -weekday, End: 6 - weekday };
  if (Object.hasOwn(steps, event.key)) target.setUTCDate(target.getUTCDate() + steps[event.key]);
  else if (event.key === 'PageUp' || event.key === 'PageDown') target = changeMonth(iso, event.key === 'PageUp' ? -1 : 1);
  else return;
  event.preventDefault();
  showMonth(target, true);
});

function updateConstraints(now = new Date()) {
  const today = moscowDay(now);
  const selected = parseDate(date.value);
  const option = space.selectedOptions[0];
  const limit = Number(option?.dataset.capacity);
  const note = [limit > 0 ? 'До ' + limit + ' гостей.' : '', option?.dataset.eligibility].filter(Boolean).join(' ');
  if (spaceNote.textContent !== note) spaceNote.textContent = note;
  if (limit > 0) guests.max = String(limit);
  else guests.removeAttribute('max');

  space.setCustomValidity(option?.value && option.parentElement.dataset.email ? '' : 'Выберите помещение.');
  let dateProblem = '';
  if (!date.value.trim()) dateProblem = 'Введите дату встречи.';
  else if (!selected) dateProblem = 'Укажите существующую дату в формате дд.мм.гггг.';
  else if (selected < today) dateProblem = 'Выберите сегодняшнюю или будущую дату.';
  date.setCustomValidity(dateProblem);
  const startPassed = selected === today && start.value <= moscowClock.format(now);
  start.setCustomValidity(!start.value ? 'Укажите время начала.' : startPassed ? 'Выберите время начала позже текущего времени в Москве.' : '');
  end.setCustomValidity(!end.value ? 'Укажите время окончания.' :
    start.value && end.value <= start.value ? 'Время окончания должно быть позже начала.' : '');
  let guestProblem = '';
  if (!Number.isSafeInteger(guests.valueAsNumber) || guests.valueAsNumber < 1) guestProblem = 'Укажите число гостей целым числом от одного.';
  else if (limit > 0 && guests.valueAsNumber > limit) guestProblem = 'Уменьшите число гостей или выберите другое помещение. Вместимость — ' + limit + '.';
  guests.setCustomValidity(guestProblem);
  format.setCustomValidity(format.value.trim() ? '' : 'Напишите, в каком формате пройдёт встреча.');
  return selected;
}

function validate() {
  const selected = updateConstraints();
  for (const field of fields) {
    if (field.validity.valid) field.removeAttribute('aria-invalid');
    else field.setAttribute('aria-invalid', 'true');
  }
  return form.reportValidity() ? selected : '';
}

function hideDraft() {
  draft.hidden = true;
  mail.removeAttribute('href');
}

function edited(event) {
  hideDraft();
  const selected = updateConstraints();
  for (const field of fields) if (field.validity.valid) field.removeAttribute('aria-invalid');
  if (event.target === date && event.type === 'input') showMonth(dayDate(selected || cursor));
  else if (renderedToday !== moscowDay()) showMonth(dayDate(cursor));
}
date.addEventListener('change', () => {
  const selected = parseDate(date.value);
  if (selected) date.value = dateLabel(selected);
});
form.addEventListener('input', edited);
form.addEventListener('change', edited);

function refreshDay() {
  if (renderedToday !== moscowDay()) {
    showMonth(dayDate(cursor), days.contains(document.activeElement));
    updateConstraints();
    if (!draft.hidden && !form.checkValidity()) hideDraft();
  }
}
window.addEventListener('pageshow', () => {
  showMonth(dayDate(parseDate(date.value) || cursor));
  updateConstraints();
});
window.addEventListener('focus', refreshDay);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDay(); });
window.setInterval(() => { if (!document.hidden) refreshDay(); }, 60000);

form.addEventListener('submit', event => {
  event.preventDefault();
  hideDraft();
  refreshDay();
  const selected = validate();
  if (!selected) return;
  date.value = dateLabel(selected);
  const option = space.selectedOptions[0];
  const house = option.parentElement;
  const when = longDate.format(dayDate(selected));
  const subject = 'Запрос на аренду — ' + option.label + ', ' + when;
  const body = [
    'Здравствуйте!', '', 'Хочу уточнить условия аренды.',
    house.label + ' · ' + option.label,
    when + ', с ' + start.value + ' до ' + end.value + ' по Москве.',
    'Число гостей — ' + guests.valueAsNumber, 'Формат — ' + format.value.trim(), '',
    'Подскажите, свободно ли помещение в это время и сколько будет стоить аренда.'
  ].join('\n');
  draft.querySelector('[data-draft-to]').textContent = 'Кому — ' + house.dataset.email;
  draft.querySelector('[data-draft-body]').textContent = body;
  mail.href = 'mailto:' + house.dataset.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body.replaceAll('\n', '\r\n'));
  draft.hidden = false;
  draft.focus();
});

mail.addEventListener('click', event => {
  if (!validate()) { event.preventDefault(); hideDraft(); }
});

const requested = new URLSearchParams(location.search).get('space');
if (requested && !space.value) space.value = [...space.options].find(option => option.value === requested)?.value || '';
showMonth(dayDate(parseDate(date.value) || moscowDay()));
updateConstraints();
form.noValidate = true;
calendar.hidden = false;
form.querySelector('[data-prepare]').hidden = false;
form.hidden = false;
const fallback = document.querySelector('[data-rental-fallback]');
if (fallback) fallback.hidden = true;
