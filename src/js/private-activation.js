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
const channel = form.elements.channel;
const telegram = form.elements.telegram;
const email = form.elements.email;
const contactFields = [name, phone, telegram, email];
const agreements = [form.elements.consent, form.elements.rules];
const agreementNote = form.querySelector('#private-agreement-note');
const { mode, receiver } = form.dataset;
const messages = JSON.parse(form.dataset.messages);
const draftNamespace = 'a-house:private-activation:v1:';
const storageKey = draftNamespace + (mode === 'live' ? 'live' : 'preview');
const rulesDocument = form.querySelector('[data-private-rules]').getAttribute('href');
const draftFields = new Map(fields.map(field => {
  const choice = field.type === 'checkbox' ? ':' + field.value : '';
  const documentKey = field.name === 'rules' ? ':' + rulesDocument : '';
  return [storageKey + ':field:' + field.name + choice + documentKey, field];
}));
const extraKey = storageKey + ':extra';
const submissionKey = storageKey + ':submission';
const migrationKey = storageKey + ':restored-preview';
const savedInTab = new Set();
const referencesInTab = new Map();
const storageMessages = ['', messages.tabOnly, messages.draftUnavailable];
const receiptHash = '#confirmed';
let accepted = false;
let sending = false;
let requestId;
let revision = 0;
let lastDraft;
let awaitingReceipt = false;
let legacyRetry = false;

function syncConditionalFields() {
  for (const group of otherFields) {
    const choices = [...form.querySelectorAll(`[name="${group.dataset.privateOther}"]`)];
    const visible = choices.some(field => field.value === 'Другое' && (field.type !== 'checkbox' || field.checked));
    group.hidden = !visible;
    group.querySelector('input').disabled = !visible;
  }
  for (const field of contactFields) {
    if (field.hasAttribute('aria-invalid')) validateContact(field);
  }
}

function valueOf(field) {
  return field.type === 'checkbox' ? String(field.checked) : field.value;
}

function setValue(field, value) {
  if (field.type === 'checkbox') field.checked = value === 'true';
  else field.value = value;
}

function captureDraft() {
  const values = new Map([...draftFields].map(([key, field]) => [key, valueOf(field)]));
  values.set(extraKey, String(extra.open));
  return values;
}

function showDraftNote(level) {
  if (level < 0) return;
  draftNote.textContent = storageMessages[level];
}

function readDraftValue(key) {
  try {
    const saved = sessionStorage.getItem(key);
    if (saved !== null) return [saved, 1];
  } catch {}
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null) return [saved, 0];
  } catch {}
  return [null, -1];
}

function readReference(key) {
  try {
    const value = JSON.parse(readDraftValue(key)[0]);
    if (/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u.test(value?.requestId) &&
        Number.isSafeInteger(value.revision) && value.revision >= 1) return value;
  } catch {}
  return null;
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
  const previewKey = draftNamespace + 'preview';
  // The old preview button saved this exact pair without marking it as an example.
  const contacts = [[previewKey + ':field:name', 'Мария Примерова'], [previewKey + ':field:phone', '+7 000 000-00-00']];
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
      storage.removeItem(previewKey + ':submission');
    } catch {}
  }
}

function restoreDraft() {
  removeLegacyExample();
  let level = -1;
  function read(key) {
    const [value, storageLevel] = readDraftValue(key);
    if (storageLevel === 1) savedInTab.add(key);
    level = Math.max(level, storageLevel);
    return value;
  }
  for (const [key, field] of draftFields) {
    const saved = read(key);
    if (saved !== null) setValue(field, saved);
  }
  extra.open = read(extraKey) === 'true';
  const saved = readReference(submissionKey);
  accepted = saved?.receipt === mode;
  requestId = saved?.requestId;
  revision = saved?.revision ?? 0;
  awaitingReceipt = Boolean(!accepted && saved?.awaitingReceipt);
  legacyRetry = awaitingReceipt && !saved.fingerprint;
  lastDraft = captureDraft();
  showDraftNote(level);

  if (mode === 'live' && !saved && read(migrationKey) === null) {
    for (const [key, field] of draftFields) {
      if (agreements.includes(field) || field.name === 'invitations' || readDraftValue(key)[0] !== null) continue;
      const previousKey = draftNamespace + 'preview' + key.slice(storageKey.length);
      const [previousValue] = readDraftValue(previousKey);
      if (previousValue !== null) setValue(field, previousValue);
    }
    if (readDraftValue(extraKey)[0] === null) extra.open = readDraftValue(draftNamespace + 'preview:extra')[0] === 'true';
    if (saveDraft() < 2) writeDraftValue(migrationKey, 'true');
  }
}

function updateSubmit() {
  const missingAgreements = agreements.filter(field => !field.checked);
  button.disabled = !receiver || sending || missingAgreements.length > 0;
  if (!agreementNote) return;

  let message = '';
  if (!sending && missingAgreements.length) {
    message = missingAgreements.length === agreements.length
      ? messages.agreementsRequired : messages[`${missingAgreements[0].name}Required`];
  }
  if (agreementNote.textContent !== message) agreementNote.textContent = message;
}

function isTelegramContact(value) {
  return /^@?[a-z\d_]{1,32}$/i.test(value) ||
    /^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/(?:[a-z\d_]{1,32}|\+\d{7,15})\/?(?:\?\S*)?$/i.test(value) ||
    /^(?:https?:\/\/)?[a-z\d_]{1,32}\.t\.me\/?(?:\?\S*)?$/i.test(value);
}

function contactError(field) {
  const value = field.value.trim();
  if (!value) {
    if (field.required) return messages[field.name + 'Required'];
    if (field === telegram && !email.value.trim()) return messages.contactRequired;
    return '';
  }
  if (field === phone) {
    const digits = phone.value.replace(/\D/g, '');
    if (!/^[+\d\s().-]+$/.test(phone.value) || digits.length < 7 || digits.length > 15) return messages.phoneInvalid;
  }
  if (field === telegram && !isTelegramContact(value)) return messages.telegramInvalid;
  if (field === email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value)) {
    return messages.emailInvalid;
  }
  return '';
}

function validateContact(field) {
  const error = contactError(field);
  const hint = document.getElementById(field.id + '-error');
  if (hint.textContent !== error) hint.textContent = error;
  if (error) field.setAttribute('aria-invalid', 'true');
  else field.removeAttribute('aria-invalid');
  return !error;
}

function updateDraft() {
  awaitingReceipt = false;
  legacyRetry = false;
  syncConditionalFields();
  saveDraft();
  updateSubmit();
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

function accept(sentDraft, reference) {
  awaitingReceipt = false;
  accepted = true;
  writeDraftValue(submissionKey, JSON.stringify({ ...reference, receipt: mode }));
  const draftStillMatches = [...sentDraft].every(([key, value]) => {
    const [saved] = readDraftValue(key);
    return key === extraKey || saved === null || saved === value;
  });
  form.reset();
  extra.open = false;
  if (draftStillMatches) saveDraft();
  else {
    for (const [key, field] of draftFields) {
      const [value] = readDraftValue(key);
      if (value !== null) setValue(field, value);
    }
    extra.open = readDraftValue(extraKey)[0] === 'true';
    lastDraft = captureDraft();
  }
  syncConditionalFields();
  if (location.hash !== receiptHash) history.pushState(null, '', receiptHash);
  showView(true);
}

async function fingerprintOf(entered) {
  const canonical = new URLSearchParams(entered);
  canonical.sort();
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical.toString()));
  return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function reserveReference(entered) {
  const preferredChannel = entered.get('telegram').trim() ? 'Telegram' : 'Электронная почта';
  let fingerprint;
  if (awaitingReceipt && preferredChannel !== entered.get('channel')) {
    const previousFingerprint = await fingerprintOf(entered);
    // Preserve the channel in an unchanged retry from the previous form.
    if (legacyRetry || readReference(submissionKey)?.fingerprint === previousFingerprint) fingerprint = previousFingerprint;
  }
  if (!fingerprint) {
    channel.value = preferredChannel;
    entered.set('channel', preferredChannel);
    fingerprint = await fingerprintOf(entered);
  }
  const key = storageKey + ':attempt:' + fingerprint;
  function reserve() {
    const existing = readReference(key) ?? referencesInTab.get(fingerprint);
    const active = readReference(submissionKey);
    const reference = existing ?? (active?.fingerprint === fingerprint ? active : null) ?? {
      requestId: legacyRetry ? requestId : crypto.randomUUID(),
      revision: legacyRetry ? revision : 1,
      fingerprint
    };
    referencesInTab.set(fingerprint, reference);
    const level = Math.max(
      writeDraftValue(key, JSON.stringify(reference)),
      writeDraftValue(submissionKey, JSON.stringify({ ...reference, receipt: null, awaitingReceipt: true }))
    );
    if (level > 0) showDraftNote(level);
    return reference;
  }
  return navigator.locks ? navigator.locks.request(storageKey, reserve) : reserve();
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
  if (sending || !receiver || agreements.some(field => !field.checked)) return;
  syncConditionalFields();
  const invalid = contactFields.filter(field => !validateContact(field));
  if (invalid.length) {
    const first = invalid[0];
    first.focus({ preventScroll: true });
    first.closest('.membership-field').scrollIntoView({ block: 'center', behavior: 'instant' });
    return;
  }

  const entered = new URLSearchParams(new FormData(form));
  saveDraft();
  sending = true;
  answers.disabled = true;
  updateSubmit();
  showSubmissionStatus(messages.sending);
  try {
    const reference = await reserveReference(entered);
    const sentDraft = captureDraft();
    saveDraft();
    const data = mode === 'test' ? new URLSearchParams() : entered;
    if (mode === 'test') {
      const answered = new Set([...entered].filter(([, value]) => value.trim()).map(([key]) => key));
      data.set('answered', [...answered].join(','));
    }
    requestId = reference.requestId;
    revision = reference.revision;
    awaitingReceipt = true;
    data.set('request_id', requestId);
    data.set('revision', String(revision));
    const receipt = await submit(data);
    if (receipt.request_id === requestId && receipt.status === 'conflict' && Number.isSafeInteger(receipt.revision)) {
      const replacement = { ...reference, requestId: crypto.randomUUID(), revision: 1 };
      referencesInTab.set(reference.fingerprint, replacement);
      writeDraftValue(storageKey + ':attempt:' + reference.fingerprint, JSON.stringify(replacement));
      writeDraftValue(submissionKey, JSON.stringify(replacement));
      awaitingReceipt = false;
      legacyRetry = false;
      showSubmissionStatus(messages.conflictingDraft);
      return;
    }
    if (receipt.status !== 'accepted' || receipt.request_id !== requestId || receipt.revision !== revision) {
      throw new Error('Unconfirmed application');
    }
    showSubmissionStatus('');
    accept(sentDraft, reference);
  } catch {
    showSubmissionStatus(messages.sendingFailed, true);
  } finally {
    sending = false;
    answers.disabled = false;
    updateSubmit();
  }
});

form.addEventListener('input', updateDraft);
form.addEventListener('change', updateDraft);
extra.addEventListener('toggle', saveDraft);
window.addEventListener('pagehide', saveDraft);

window.addEventListener('hashchange', () => showView());
window.addEventListener('popstate', () => showView());
window.addEventListener('pageshow', updateSubmit);
window.addEventListener('storage', event => {
  const field = draftFields.get(event.key);
  if (!field || sending || field === document.activeElement || event.newValue === null || savedInTab.has(event.key)) return;
  setValue(field, event.newValue);
  lastDraft.set(event.key, valueOf(field));
  syncConditionalFields();
  updateSubmit();
});
restoreDraft();
syncConditionalFields();
showView();
if (receiver && awaitingReceipt) showSubmissionStatus(messages.sendingFailed, true);
updateSubmit();

if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .9) return;
    if (!extra.open) extra.setAttribute('data-disclosure-entered', '');
    observer.disconnect();
  }, { rootMargin: '0px 0px -8% 0px', threshold: .9 });
  observer.observe(extra.querySelector('summary'));
}
