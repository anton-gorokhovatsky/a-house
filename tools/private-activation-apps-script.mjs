import { pathToFileURL } from 'node:url';
import { privateActivationExample } from './private-activation.mjs';

export function privateActivationAppsScript(spreadsheetId) {
  if (!/^[\w-]{25,}$/.test(spreadsheetId ?? '')) throw new Error('Provide the test spreadsheet ID');
  return `const SPREADSHEET_ID = ${JSON.stringify(spreadsheetId)};
const EXAMPLE_FIELDS = ${JSON.stringify(privateActivationExample, null, 2)};
const FIRST_ANSWER_ROW = 3;
const REQUEST_ID_COLUMN = EXAMPLE_FIELDS.length + 2;

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(event) {
  const { request_id: id, answered = '' } = event.parameter;
  const revision = Number(event.parameter.revision);
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) || answered.length > 500 ||
      !Number.isSafeInteger(revision) || revision < 1) {
    return reply({ status: 'invalid' });
  }
  const selectedFields = new Set(answered.split(','));
  if (!['name', 'phone', 'consent', 'rules'].every(field => selectedFields.has(field))) {
    return reply({ status: 'invalid' });
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(7000)) return reply({ status: 'unavailable' });
  try {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetById(0);
    const lastRow = sheet.getLastRow();
    const existing = lastRow >= FIRST_ANSWER_ROW && sheet.getRange(FIRST_ANSWER_ROW, REQUEST_ID_COLUMN, lastRow - FIRST_ANSWER_ROW + 1, 1)
      .createTextFinder(id).matchEntireCell(true).findNext();
    const row = existing ? existing.getRow() : lastRow + 1;
    const savedRevision = existing ? Number(sheet.getRange(row, REQUEST_ID_COLUMN + 1).getValue()) : 0;
    const sample = EXAMPLE_FIELDS.map(([key, , value]) => selectedFields.has(key) ? value : '');
    if (savedRevision > revision) return reply({ status: 'conflict', request_id: id, revision: savedRevision });
    if (savedRevision === revision) {
      const [savedName, savedPhone, , ...savedAnswers] = sheet.getRange(row, 1, 1, REQUEST_ID_COLUMN - 1).getValues()[0];
      const savedSample = [savedName, savedPhone, ...savedAnswers];
      const sameAnswers = sample.every((value, index) => Boolean(value) === Boolean(savedSample[index]));
      return reply({ status: sameAnswers ? 'accepted' : 'conflict', request_id: id, revision });
    }
    const [name, phone, ...answers] = sample;
    const received = existing ? sheet.getRange(row, 3).getValue() : new Date();
    // Sheets interprets a leading plus as a formula even in a text-formatted cell.
    const values = [name, "'" + phone, received, ...answers, id, revision];
    if (existing) sheet.getRange(row, 1, 1, values.length).setValues([values]);
    else sheet.appendRow(values);
    SpreadsheetApp.flush();
    return reply({ status: 'accepted', request_id: id, revision });
  } catch {
    return reply({ status: 'unavailable' });
  } finally {
    lock.releaseLock();
  }
}
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(privateActivationAppsScript(process.argv[2]));
}
