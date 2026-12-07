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
const help = form.querySelector('[data-private-help]');
const helpURL = help.getAttribute('href');
const phone = form.elements.phone;
const name = form.elements.name;
const { mode, receiver } = form.dataset;
const messages = JSON.parse(form.dataset.messages);
const storageKey = 'a-house:private-activation:v1:' + (mode === 'live' ? 'live' : 'preview');
const rulesDocument = form.querySelector('[data-private-rules]').getAttribute('href');
const draftFields = new Map(fields.map(field => {
  const choice = field.type === 'checkbox' ? ':' + field.value : '';
  const documentKey = field.name === 'rules' ? ':' + rulesDocument : '';
  return [storageKey + ':field:' + field.name + choice + documentKey, field];
}));
const extraKey = storageKey + ':extra';
const submissionKey = storageKey + ':submission';
const savedInTab = new Set();
const storageMessages = ['', messages.tabOnly, messages.draftUnavailable];
const receiptHash = '#confirmed';
let accepted = false;
let sending = false;
let requestId;
let revision = 0;
let lastDraft;
let awaitingReceipt = false;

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
  values.set(submissionKey, JSON.stringify({ requestId, revision, receipt: accepted ? mode : null, awaitingReceipt }));
  return values;
}

function showDraftNote(level) {
  if (level < 0) return;
  draftNote.textContent = storageMessages[level];
  draftNote.hidden = level === 0;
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

function removeLegacyExample() {
  if (mode === 'live') return;
  // The old preview button saved this exact pair without marking it as an example.
  const contacts = [[storageKey + ':field:name', 'Мария Примерова'], [storageKey + ':field:phone', '+7 000 000-00-00']];
  const stores = [];
  for (const storageName of ['sessionStorage', 'localStorage']) {
    try {
      const storage = window[storageName];
      stores.push({ storage, values: contacts.map(([key]) => storage.getItem(key)) });
    } catch {}
  }
  const visibleExample = contacts.every(([, example], index) =>
    stores.find(({ values }) => values[index] !== null)?.values[index] === example);
  if (!visibleExample) return;
  for (const { storage } of stores) {
    try {
      for (const [key, example] of contacts) {
        if (storage.getItem(key) === example) storage.removeItem(key);
      }
      storage.removeItem(submissionKey);
    } catch {}
  }
}

function restoreDraft() {
  removeLegacyExample();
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
    if (typeof saved?.requestId === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u.test(saved.requestId)) {
      requestId = saved.requestId;
    }
    revision = Number.isSafeInteger(saved?.revision) && saved.revision >= 0 ? saved.revision : 0;
    awaitingReceipt = Boolean(requestId && revision && !accepted && saved?.awaitingReceipt === true);
  } catch {}
  lastDraft = captureDraft();
  showDraftNote(level);
}

function updateDraft() {
  awaitingReceipt = false;
  accepted = false;
  syncOtherFields();
  saveDraft();
}

function showView(focus = false) {
  const completed = Boolean(receiver) && accepted && location.hash === receiptHash;
  entry.hidden = completed;
  confirmation.hidden = !completed;
  if (completed && focus) {
    confirmationTitle.focus({ preventScroll: true });
    confirmation.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}

function accept() {
  awaitingReceipt = false;
  accepted = true;
  saveDraft();
  if (location.hash !== receiptHash) history.pushState(null, '', receiptHash);
  showView(true);
}

function showSubmissionStatus(message, includeReference = false) {
  const reference = includeReference && requestId;
  status.textContent = reference ? message + ' ' + messages.supportReference + '\u00a0' + reference.slice(0, 8) + '.' : message;
  help.setAttribute('href', reference ? helpURL + '?subject=' + encodeURIComponent('Анкета A–Private ' + reference) : helpURL);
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
  if (sending || !receiver) return;
  if (accepted) {
    accept();
    return;
  }
  name.setCustomValidity(name.value.trim() ? '' : messages.nameRequired);
  const digits = phone.value.replace(/\D/g, '');
  const validPhone = /^[+\d\s().-]+$/.test(phone.value) && digits.length >= 7 && digits.length <= 15;
  phone.setCustomValidity(validPhone ? '' : messages.phoneInvalid);
  if (!form.reportValidity()) return;

  requestId ??= crypto.randomUUID();
  const entered = new URLSearchParams(new FormData(form));
  const data = mode === 'test' ? new URLSearchParams() : entered;
  if (mode === 'test') {
    const answered = new Set([...entered].filter(([, value]) => value.trim()).map(([key]) => key));
    data.set('answered', [...answered].join(','));
  }
  if (!awaitingReceipt) revision++;
  data.set('request_id', requestId);
  data.set('revision', String(revision));
  awaitingReceipt = true;
  saveDraft();
  sending = true;
  answers.disabled = true;
  button.disabled = true;
  showSubmissionStatus(messages.sending);
  try {
    const receipt = await submit(data);
    if (receipt.request_id === requestId && receipt.status === 'conflict' && Number.isSafeInteger(receipt.revision)) {
      revision = Math.max(revision, receipt.revision);
      awaitingReceipt = false;
      saveDraft();
      showSubmissionStatus(messages.conflictingDraft, true);
      return;
    }
    if (receipt.status !== 'accepted' || receipt.request_id !== requestId || receipt.revision !== revision) {
      throw new Error('Unconfirmed application');
    }
    showSubmissionStatus('');
    accept();
  } catch {
    showSubmissionStatus(messages.sendingFailed, true);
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
  awaitingReceipt = false;
  syncOtherFields();
});
restoreDraft();
syncOtherFields();
showView();
if (receiver && awaitingReceipt) showSubmissionStatus(messages.sendingFailed, true);
button.disabled = !receiver;
