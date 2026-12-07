const activation = document.querySelector('[data-card-activation]');
const form = activation.querySelector('[data-private-form]');
const entry = activation.querySelector('[data-activation-entry]');
const confirmation = activation.querySelector('[data-activation-confirmation]');
const confirmationTitle = confirmation.querySelector('h1');
const button = form.querySelector('[type=submit]');
const status = form.querySelector('[data-private-result]');
const phone = form.elements.phone;
const name = form.elements.name;
const example = form.querySelector('[data-private-example]');
const receiver = form.dataset.receiver;
const receiptHash = '#confirmed';
let accepted = false;
let sending = false;
let requestId;

for (const item of confirmation.querySelectorAll('[data-activation-preview]')) item.hidden = Boolean(receiver);

function showView(focus = false) {
  const completed = accepted && location.hash === receiptHash;
  entry.hidden = completed;
  confirmation.hidden = !completed;
  if (completed && focus) {
    confirmationTitle.focus({ preventScroll: true });
    confirmation.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}

function accept() {
  accepted = true;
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
    if (!response.ok || (await response.json()).status !== 'accepted') throw new Error('Unconfirmed application');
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
  const data = new URLSearchParams(new FormData(form));
  data.set('request_id', requestId);
  sending = true;
  button.disabled = true;
  status.textContent = 'Отправляем анкету…';
  try {
    await submit(data);
    status.textContent = '';
    form.reset();
    accept();
  } catch {
    status.textContent = 'Отправку не удалось подтвердить. Ответы остались в форме. Попробуйте ещё раз.';
  } finally {
    sending = false;
    button.disabled = false;
  }
});

for (const field of [name, phone]) field.addEventListener('input', () => field.setCustomValidity(''));

if (example) {
  example.addEventListener('click', () => {
    if (!name.value.trim()) name.value = 'Мария Примерова';
    if (!phone.value.trim()) phone.value = '+7 000 000-00-00';
    for (const field of [name, phone]) field.setCustomValidity('');
    name.focus();
  });
  example.disabled = false;
}

const consentLink = form.querySelector('a[href="#private-consent-text"]');
if (consentLink) consentLink.addEventListener('click', () => {
  const disclosure = document.getElementById('private-consent-text');
  disclosure.open = true;
  disclosure.querySelector('summary').focus();
});

window.addEventListener('hashchange', () => showView());
window.addEventListener('popstate', () => showView());
button.disabled = false;
