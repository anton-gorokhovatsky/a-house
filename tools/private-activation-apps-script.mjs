import { pathToFileURL } from 'node:url';
import { privateActivationExample } from './private-activation.mjs';

export function privateActivationAppsScript(spreadsheetId) {
  if (!/^[\w-]{25,}$/.test(spreadsheetId ?? '')) throw new Error('Provide the application spreadsheet ID');
  return `const SPREADSHEET_ID = ${JSON.stringify(spreadsheetId)};
const EXAMPLE_FIELDS = ${JSON.stringify(privateActivationExample, null, 2)};
const FIRST_ANSWER_ROW = 3;
const REQUEST_ID_COLUMN = EXAMPLE_FIELDS.length + 2;
const JOURNAL_SHEET_NAME = 'Журнал отправки';
const WEB_APPLICATION = 'Веб-анкета';

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function reportAttempt(attempt, outcome) {
  console.info({ message: 'A-Private application', ...attempt, outcome });
}

function beginAttempt(book, attempt) {
  try {
    const journal = book.getSheetByName(JOURNAL_SHEET_NAME);
    if (!journal) return null;
    journal.appendRow([new Date(), attempt.id, attempt.revision, 'Обрабатывается', '', attempt.key]);
    SpreadsheetApp.flush();
    return journal;
  } catch {
    return null;
  }
}

function finishAttempt(journal, attempt, outcome) {
  reportAttempt(attempt, outcome);
  if (!journal) return;
  for (let retry = 0; retry < 2; retry++) {
    try {
      const cell = journal.getRange(2, 6, journal.getLastRow() - 1, 1)
        .createTextFinder(attempt.key).matchEntireCell(true).findNext();
      if (!cell) continue;
      journal.getRange(cell.getRow(), 4, 1, 2).setValues([[outcome, new Date()]]);
      SpreadsheetApp.flush();
      return;
    } catch {}
  }
  reportAttempt(attempt, 'Результат не попал в журнал');
}

function applicationAnswers(event) {
  const { parameter = {}, parameters = {} } = event;
  if (typeof parameter.answered === 'string') {
    if (parameter.answered.length > 500) return null;
    const selected = new Set(parameter.answered.split(','));
    if (!['name', 'phone', 'consent', 'rules'].every(field => selected.has(field))) return null;
    const values = EXAMPLE_FIELDS.map(([key, , sample]) => selected.has(key) ? sample : '');
    return { values, source: '' };
  }
  const { name = '', phone = '', consent, rules } = parameter;
  const phoneDigits = phone.replace(/\\D/g, '');
  if (!name.trim() || name.length > 200 || phone.length > 48 || !/^[+\\d\\s().-]+$/.test(phone) ||
      phoneDigits.length < 7 || phoneDigits.length > 15 || consent !== 'yes' || rules !== 'yes') return null;
  const yesFields = ['consent', 'rules', 'invitations'];
  const values = EXAMPLE_FIELDS.map(([key]) => {
    const entries = parameters[key] || [];
    if (yesFields.includes(key)) return entries.includes('yes') ? 'Да' : '';
    return entries.join('\\n');
  });
  return values.some(value => value.length > 1900) ? null : { values, source: WEB_APPLICATION };
}

function literal(value) {
  // Keep the exact text, including a leading plus, zero, apostrophe or formula character.
  return value ? "'" + value : '';
}

function doPost(event) {
  const { request_id: id, revision: rawRevision } = event.parameter || {};
  const revision = Number(rawRevision);
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) ||
      !Number.isSafeInteger(revision) || revision < 1) {
    console.info('A-Private application rejected without a valid reference');
    return reply({ status: 'invalid' });
  }
  const attempt = { id, revision, key: Utilities.getUuid() };
  reportAttempt(attempt, 'Получена попытка');
  let journal;
  let lock;
  let outcome = 'Запись не подтверждена';
  try {
    const book = SpreadsheetApp.openById(SPREADSHEET_ID);
    journal = beginAttempt(book, attempt);
    const application = applicationAnswers(event);
    if (!application) {
      outcome = 'Требуется исправление';
      return reply({ status: 'invalid' });
    }

    lock = LockService.getScriptLock();
    if (!lock.tryLock(7000)) {
      outcome = 'Хранилище занято';
      return reply({ status: 'unavailable' });
    }
    const sheet = book.getSheetById(0);
    const lastRow = sheet.getLastRow();
    const existing = lastRow >= FIRST_ANSWER_ROW && sheet.getRange(FIRST_ANSWER_ROW, REQUEST_ID_COLUMN, lastRow - FIRST_ANSWER_ROW + 1, 1)
      .createTextFinder(id).matchEntireCell(true).findNext();
    const { values, source } = application;
    if (existing) {
      const saved = sheet.getRange(existing.getRow(), 1, 1, REQUEST_ID_COLUMN + 2).getValues()[0];
      const savedRevision = Number(saved[REQUEST_ID_COLUMN]);
      const savedSource = saved[REQUEST_ID_COLUMN + 1];
      const savedAnswers = [saved[0], saved[1], ...saved.slice(3, REQUEST_ID_COLUMN - 1)];
      const sameAnswers = revision === savedRevision && source === savedSource &&
        values.every((value, index) => value === String(savedAnswers[index]));
      outcome = sameAnswers ? 'Повтор подтверждён' : 'Ответы расходятся';
      return reply({ status: sameAnswers ? 'accepted' : 'conflict', request_id: id, revision: savedRevision });
    }
    const [name, phone, ...answers] = values.map(literal);
    sheet.appendRow([name, phone, new Date(), ...answers, id, revision, source]);
    SpreadsheetApp.flush();
    outcome = 'Анкета записана';
    return reply({ status: 'accepted', request_id: id, revision });
  } catch {
    return reply({ status: 'unavailable' });
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
    finishAttempt(journal, attempt, outcome);
  }
}
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(privateActivationAppsScript(process.argv[2]));
}
