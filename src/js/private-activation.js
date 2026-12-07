const activation = document.querySelector('[data-card-activation]');
const form = activation.querySelector('[data-private-form]');
const entry = activation.querySelector('[data-activation-entry]');
const confirmation = activation.querySelector('[data-activation-confirmation]');
const confirmationTitle = confirmation.querySelector('h1');
const answers = form.querySelector('[data-private-answers]');
const extra = form.querySelector('[data-private-extra]');
const fields = [...answers.querySelectorAll('input[name], textarea[name], select[name]')];
const otherFields = form.querySelectorAll('[data-private-other]');
const button = form.querySelector('[type=submit]');
const status = form.querySelector('[data-private-result]');
const draftNote = form.querySelector('[data-private-draft-note]');
const phone = form.elements.phone;
const name = form.elements.name;
const followUp = confirmation.querySelector('[data-activation-follow-up]');
const { mode, receiver } = form.dataset;
const localReceipt = mode !== 'live';
const storageKey = 'a-house:private-activation:v1:' + (mode === 'live' ? 'live' : 'preview');
const draftFields = new Map(fields.map(field => {
  const choice = field.type === 'checkbox' ? ':' + field.value : '';
  return [storageKey + ':field:' + field.name + choice, field];
}));
const extraKey = storageKey + ':extra';
const submissionKey = storageKey + ':submission';
const savedInTab = new Set();
const storageMessages = [
  'Черновик сохранён в этом браузере.',
  'Черновик сохранён до закрытия вкладки.',
  'Браузер не смог сохранить черновик. Оставьте страницу открытой.'
];
const receiptHash = '#confirmed';
let accepted = false;
let sending = false;
let requestId;
let revision = 0;
let lastDraft;

if (localReceipt) {
  confirmationTitle.textContent = 'Анкета сохранена';
  confirmation.querySelector('[data-activation-farewell]').hidden = true;
  confirmation.querySelector('[data-activation-draft-link]').hidden = false;
}

function syncOtherFields() {
  for (const group of otherFields) {
    const choices = [...form.querySelectorAll(`[name="${group.dataset.privateOther}"]`)];
    const visible = choices.some(field => field.value === 'Другое' && (field.type !== 'checkbox' || field.checked));
    group.hidden = !visible;
    group.querySelector('input').disabled = !visible;
  }
}

function valueOf(field) {
  return field.type === 'checkbox' ? String(field.checked) : field.value;
}

function setValue(field, value) {
  if (field.type === 'checkbox') field.checked = value === 'true';
  else field.value = value;
  field.setCustomValidity('');
}

function captureDraft() {
  const values = new Map([...draftFields].map(([key, field]) => [key, valueOf(field)]));
  values.set(extraKey, String(extra.open));
  values.set(submissionKey, JSON.stringify({ requestId, revision, receipt: accepted ? mode : null }));
  return values;
}

function showDraftNote(level) {
  if (level < 0) return;
  draftNote.textContent = storageMessages[level];
  draftNote.hidden = false;
}

function writeDraftValue(key, value) {
  try {
    localStorage.setItem(key, value);
    try { sessionStorage.removeItem(key); } catch {}
    return 0;
  } catch {
    try {
      sessionStorage.setItem(key, value);
      return 1;
    } catch {
      return 2;
    }
  }
}

function saveDraft() {
  const current = captureDraft();
  let changed = false;
  let failed = false;
  for (const [key, value] of current) {
    if (lastDraft.get(key) === value) continue;
    changed = true;
    const level = writeDraftValue(key, value);
    if (level === 2) {
      failed = true;
      continue;
    }
    lastDraft.set(key, value);
    if (level === 1) savedInTab.add(key);
    else savedInTab.delete(key);
  }
  const level = failed ? 2 : savedInTab.size > 0 ? 1 : 0;
  if (changed) showDraftNote(level);
  return level;
}

function restoreDraft() {
  let level = -1;
  function read(key) {
    try {
      const current = sessionStorage.getItem(key);
      if (current !== null) {
        savedInTab.add(key);
        level = Math.max(level, 1);
        return current;
      }
    } catch {}
    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) level = Math.max(level, 0);
      return saved;
    } catch { return null; }
  }
  for (const [key, field] of draftFields) {
    const saved = read(key);
    if (saved !== null) setValue(field, saved);
  }
  extra.open = read(extraKey) === 'true';
  try {
    const saved = JSON.parse(read(submissionKey));
    accepted = saved?.receipt === mode;
    requestId = typeof saved?.requestId === 'string' ? saved.requestId : undefined;
    revision = Number.isSafeInteger(saved?.revision) && saved.revision >= 0 ? saved.revision : 0;
  } catch {}
  lastDraft = captureDraft();
  showDraftNote(level);
}

function updateDraft() {
  if (mode !== 'test') requestId = undefined;
  accepted = false;
  syncOtherFields();
  saveDraft();
}

function showView(focus = false) {
  const completed = accepted && location.hash === receiptHash;
  entry.hidden = completed;
  confirmation.hidden = !completed;
  if (completed && localReceipt) {
    followUp.textContent = savedInTab.size > 0 ? 'К ответам можно вернуться, пока эта вкладка открыта.' : 'К ответам можно вернуться в этом браузере.';
  }
  if (completed && focus) {
    confirmationTitle.focus({ preventScroll: true });
    confirmation.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}

function accept() {
  if (localReceipt && saveDraft() === 2) return;
  accepted = true;
  if (saveDraft() === 2 && localReceipt) {
    accepted = false;
    return;
  }
  if (location.hash !== receiptHash) history.pushState(null, '', receiptHash);
  showView(true);
}

async function submit(data) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(receiver, {
      method: 'POST',
      credentials: 'omit',
      body: data,
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    if (!response.ok) throw new Error('Unconfirmed application');
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending) return;
  if (accepted) {
    accept();
    return;
  }
  name.setCustomValidity(name.value.trim() ? '' : 'Введите имя и фамилию.');
  const digits = phone.value.replace(/\D/g, '');
  const validPhone = /^[+\d\s().-]+$/.test(phone.value) && digits.length >= 7 && digits.length <= 15;
  phone.setCustomValidity(validPhone ? '' : 'Проверьте номер телефона и попробуйте ещё раз.');
  if (!form.reportValidity()) return;

  if (!receiver) {
    accept();
    return;
  }
  requestId ??= crypto.randomUUID();
  const entered = new URLSearchParams(new FormData(form));
  const data = mode === 'test' ? new URLSearchParams() : entered;
  if (mode === 'test') {
    const answered = new Set([...entered].filter(([, value]) => value.trim()).map(([key]) => key));
    data.set('answered', [...answered].join(','));
    data.set('revision', String(++revision));
  }
  data.set('request_id', requestId);
  saveDraft();
  sending = true;
  answers.disabled = true;
  button.disabled = true;
  status.textContent = 'Отправляем анкету…';
  try {
    const receipt = await submit(data);
    if (mode === 'test' && receipt.request_id === requestId && receipt.status === 'conflict' && Number.isSafeInteger(receipt.revision)) {
      revision = Math.max(revision, receipt.revision);
      saveDraft();
      status.textContent = 'Анкета изменилась в другой вкладке. Ваши ответы остались в форме. Чтобы записать их, отправьте анкету ещё раз.';
      return;
    }
    if (receipt.status !== 'accepted' ||
        (mode === 'test' && (receipt.request_id !== requestId || receipt.revision !== revision))) {
      throw new Error('Unconfirmed application');
    }
    status.textContent = '';
    accept();
  } catch {
    status.textContent = 'Отправку не удалось подтвердить. Ответы остались в форме. Попробуйте ещё раз.';
  } finally {
    sending = false;
    answers.disabled = false;
    button.disabled = false;
  }
});

for (const field of [name, phone]) field.addEventListener('input', () => field.setCustomValidity(''));
form.addEventListener('input', updateDraft);
form.addEventListener('change', updateDraft);
extra.addEventListener('toggle', saveDraft);
window.addEventListener('pagehide', saveDraft);

window.addEventListener('hashchange', () => showView());
window.addEventListener('popstate', () => showView());
window.addEventListener('storage', event => {
  const field = draftFields.get(event.key);
  if (!field || sending || field === document.activeElement || event.newValue === null || savedInTab.has(event.key)) return;
  setValue(field, event.newValue);
  lastDraft.set(event.key, valueOf(field));
  accepted = false;
  syncOtherFields();
});
restoreDraft();
syncOtherFields();
showView();
button.disabled = false;
