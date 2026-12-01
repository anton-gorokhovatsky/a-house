// Called by the scheduled job inside the connected Google Drive tool environment.
// Only counts and the refresh time leave this function; comments are carried as literal cell values.
(async function syncJurySheet(tools, workspace) {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  async function local(command, max = 700) {
    const result = await tools.exec_command({ cmd: `node jury/final/hosted/sheets-sync.mjs ${command}`,
      workdir: workspace, max_output_tokens: max, yield_time_ms: 10000, sandbox_permissions: 'require_escalated',
      justification: 'Разрешить синхронизировать таблицу результатов жюри с рабочей базой конкурса?',
      prefix_rule: ['node', 'jury/final/hosted/sheets-sync.mjs'] });
    let output = result.output;
    let state = result;
    while (state.session_id && state.exit_code == null) {
      state = await tools.write_stdin({session_id: state.session_id, chars: '', yield_time_ms: 1000, max_output_tokens: max});
      output += state.output;
    }
    check(state.exit_code === 0, `Local export failed at ${command.split(' ')[0]}`);
    return output.trim();
  }
  function read(result) {
    check(result && !result.isError && result.structuredContent, 'Google Drive request failed');
    return result.structuredContent;
  }
  const {spreadsheet, titles} = JSON.parse(await local('target'));
  const doc = read(await tools.mcp__codex_apps__google_drive_get_file_metadata({fileId: spreadsheet,
    fields: 'id,mimeType'}));
  check(doc.id === spreadsheet && doc.mime_type === 'application/vnd.google-apps.spreadsheet', 'Results spreadsheet not found');
  const props = read(await tools.mcp__codex_apps__google_drive_get_spreadsheet_metadata({spreadsheet_id: spreadsheet}));
  const grid = titles.map(title => props.sheets.find(s => s.properties.title === title)?.properties);
  check(grid.every(p => Number.isInteger(p?.sheetId) && Number.isInteger(p?.gridProperties?.rowCount)), 'Results tab missing');
  const args = grid.flatMap(p => [p.sheetId, p.gridProperties.rowCount]).join(' ');
  const lock = await tools.exec_command({cmd: 'python3 jury/final/hosted/sheets-lock.py', workdir: workspace,
    tty: true, yield_time_ms: 500, max_output_tokens: 50, sandbox_permissions: 'require_escalated',
    justification: 'Разрешить взять локальную файловую блокировку sync.lock на время выгрузки?', prefix_rule: ['python3', 'jury/final/hosted/sheets-lock.py']});
  if (lock.output.trim() === 'busy') return { skipped: 'another refresh holds the lock' };
  check(lock.session_id && lock.output.trim() === 'locked', 'Could not lock the export');
  async function renew() {
    const res = await tools.write_stdin({session_id: lock.session_id, chars: 'renew\n', yield_time_ms: 250, max_output_tokens: 50});
    check(res.exit_code == null && res.output.includes('held'), 'Export lock expired');
  }
  async function cells(ranges) {
    return read(await tools.mcp__codex_apps__google_drive_get_spreadsheet_cells({spreadsheet_id: spreadsheet, ranges, cell_fields: 'userEnteredValue'})).sheets;
  }
  const stamps = titles.map(title => `'${title}'!B1`);
  const stamp = part => part?.rowData?.[0]?.values?.[0]?.userEnteredValue?.stringValue;
  let batch;
  try {
    batch = JSON.parse(await local(`prepare ${args}`));
    check(/^[0-9a-f-]{36}$/.test(batch.run) && Number.isInteger(batch.chunks) && batch.chunks > 0 && Number.isInteger(batch.length), 'Invalid export');
    check(Number.isInteger(batch.juryBallots) && batch.juryBallots >= 0 && batch.juryBallots <= batch.ballots,
      'Подсчёт сохранённых оценок жюри');
    const previous = await cells(stamps);
    if (previous.some(s => stamp(s.data[0]) > batch.stamp)) return { skipped: 'newer snapshot is already visible' };
    const parts = [];
    for (let n = 0; n < batch.chunks; n += 6) {
      if (n) await renew();
      const next = await Promise.all(Array.from({length: Math.min(6, batch.chunks - n)}, (_, i) => local(`chunk ${batch.run} ${n+i}`, 12500)));
      parts.push(...next.map(v => JSON.parse(v)));
    }
    const payload = parts.join('');
    check(payload.length === batch.length, 'Incomplete export');
    const requests = JSON.parse(payload);
    const bodies = grid.map(sheet => requests.find(request => request.updateCells?.range?.sheetId === sheet.sheetId)?.updateCells);
    check(bodies.every(body => body?.range.startRowIndex === 2 && body.range.startColumnIndex === 0 &&
      body.range.endColumnIndex > 0 && body.range.endColumnIndex <= 26), 'Диапазоны выгрузки');
    const ranges = titles.flatMap((title, i) => {
      const { endColumnIndex, endRowIndex } = bodies[i].range;
      const lastColumn = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[endColumnIndex - 1];
      return [stamps[i], `'${title}'!A3:${lastColumn}${endRowIndex}`];
    });
    await renew();
    read(await tools.mcp__codex_apps__google_drive_batch_update_spreadsheet({spreadsheet_id: spreadsheet, requests}));
    const saved = await cells(ranges);
    for (let i = 0; i < titles.length; i++) {
      const title = titles[i];
      const data = saved.find(s => s.properties.title === title)?.data;
      const time = data?.find(part => part.startColumn === 1);
      check(stamp(time) === batch.stamp, `Сверка времени снимка на листе «${title}»`);
      const body = data?.find(part => part.startRow === 2 && (part.startColumn ?? 0) === 0);
      check(body, `Чтение диапазона на листе «${title}»`);
      const actual = body.rowData ?? [];
      const expected = bodies[i].rows;
      for (let row = 0; row < Math.max(expected.length, actual.length); row++) {
        for (let column = 0; column < bodies[i].range.endColumnIndex; column++) {
          const value = rows => rows[row]?.values?.[column]?.userEnteredValue ?? null;
          check(JSON.stringify(value(actual)) === JSON.stringify(value(expected)), `Сверка значений на листе «${title}»`);
        }
      }
    }
    return { refreshedMoscow: batch.stamp, verifiedJuryBallots: batch.juryBallots };
  } finally {
    try { if (batch?.run) await local(`finish ${batch.run}`); }
    finally { await tools.write_stdin({session_id: lock.session_id, chars: 'done\n', yield_time_ms: 250, max_output_tokens: 50}); }
  }
})
