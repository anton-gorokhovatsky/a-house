import assert from 'node:assert/strict';
import { setImmediate as tick } from 'node:timers/promises';
import { SessionPdfs } from './sheets.mjs';

const file = (id, seed) => ({ id, bytes: 32, data: Uint8Array.from({ length: 32 }, (_, i) => i + seed), tag: '"original"' });
const a = file('a', 0);
const b = file('b', 64);
const signal = () => new AbortController().signal;

function storage({ ignoreRange = false, delayed = false, validators = true } = {}) {
  const files = [a, b].map(item => ({ ...item }));
  const calls = [];
  let fault;
  function request(route, options) {
    const source = files.find(item => route === '/storage/v1/object/authenticated/jury-final/' + item.id + '.pdf');
    assert.ok(source);
    const match = /^bytes=(\d+)-(\d+)$/.exec(options.range || '');
    const partial = match && !ignoreRange;
    const begin = partial ? Number(match[1]) : 0;
    const end = partial ? Number(match[2]) + 1 : source.bytes;
    const call = { id: source.id, begin, end, signal: options.signal };
    calls.push(call);
    const reply = () => {
      if (fault === 'unavailable') return new Response(null, { status: 503 });
      const headers = { 'content-type': 'application/pdf' };
      if (validators) headers.etag = source.tag;
      if (partial) headers['content-range'] = fault === 'wrong range'
        ? 'bytes 1-2/' + source.bytes : 'bytes ' + begin + '-' + (end - 1) + '/' + source.bytes;
      const body = source.data.slice(begin, end - (fault === 'short' ? 1 : 0));
      return new Response(body, { status: partial ? 206 : 200, headers });
    };
    if (!delayed) return Promise.resolve(reply());
    return new Promise((resolve, reject) => {
      call.resolve = () => resolve(reply());
      options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
    });
  }
  return { request, calls, files, setFault: value => { fault = value; } };
}

async function equal(read, data) {
  const blob = await read;
  assert.equal(blob.type, 'application/pdf');
  assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), data);
}

{
  const server = storage();
  let admitted = true;
  const pdfs = new SessionPdfs(server.request, async () => { if (!admitted) throw new Error('Access ended'); }, 96);
  await equal(pdfs.read(a, 0, 8, signal()), a.data.slice(0, 8));
  await equal(pdfs.read(a, 4, 16, signal()), a.data.slice(4, 16));
  await equal(pdfs.read(a, 24, 32, signal()), a.data.slice(24));
  await equal(pdfs.read(a, 0, 32, signal()), a.data);
  assert.deepEqual(server.calls.map(({ begin, end }) => [begin, end]), [[0, 8], [8, 16], [24, 32], [16, 24]]);
  await equal(pdfs.read(b, 0, 32, signal()), b.data);
  await equal(pdfs.read(a, 0, 32, signal()), a.data);
  assert.equal(server.calls.length, 5, 'Returning to another viewed file uses the retained authenticated data.');
  admitted = false;
  await assert.rejects(pdfs.read(a, 0, 8, signal()), /Access ended/);
  assert.equal(server.calls.length, 5);
  pdfs.close();
  assert.equal(pdfs.retainedBytes, 0);
}

{
  const server = storage({ ignoreRange: true });
  const pdfs = new SessionPdfs(server.request, async () => {});
  await equal(pdfs.read(a, 4, 8, signal()), a.data.slice(4, 8));
  await equal(pdfs.read(a, 0, 32, signal()), a.data);
  assert.equal(server.calls.length, 1, 'A server returning the whole file for a Range is cached once.');
  pdfs.close();
}

{
  const server = storage();
  const pdfs = new SessionPdfs(server.request, async () => {}, 32);
  await equal(pdfs.read(a, 24, 32, signal()), a.data.slice(24));
  await equal(pdfs.read(b, 0, 16, signal()), b.data.slice(0, 16));
  await equal(pdfs.read(a, 0, 8, signal()), a.data.slice(0, 8));
  await equal(pdfs.read(a, 0, 32, signal()), a.data);
  assert.deepEqual(server.calls.filter(call => call.id === a.id).map(({ begin, end }) => [begin, end]),
    [[24, 32], [0, 8], [8, 24]], 'A full read keeps the fragments it already owns when the cache is full.');
  assert.ok(pdfs.retainedBytes <= 32);
  await equal(pdfs.read(b, 0, 16, signal()), b.data.slice(0, 16));
  assert.equal(server.calls.filter(call => call.id === b.id).length, 2, 'The least recently used ranges are evicted.');
  assert.ok(pdfs.retainedBytes <= 32);
  pdfs.close();
}

{
  const server = storage({ delayed: true });
  const pdfs = new SessionPdfs(server.request, async () => {});
  const preview = new AbortController();
  const first = pdfs.read(a, 0, 8, preview.signal);
  const second = pdfs.read(a, 0, 16, signal());
  await tick();
  assert.equal(server.calls.length, 1, 'Overlapping readers share an in-flight range.');
  const rejected = assert.rejects(first, { name: 'AbortError' });
  preview.abort();
  await rejected;
  assert.equal(server.calls[0].signal.aborted, false, 'Cancelling the preview preserves the download.');
  server.calls[0].resolve();
  await tick();
  assert.deepEqual([server.calls[1].begin, server.calls[1].end], [8, 16]);
  server.calls[1].resolve();
  await equal(second, a.data.slice(0, 16));

  const departed = new AbortController();
  const waiting = pdfs.read(a, 16, 24, departed.signal);
  await tick();
  const cancelled = assert.rejects(waiting, { name: 'AbortError' });
  departed.abort();
  await cancelled;
  assert.equal(server.calls[2].signal.aborted, true, 'Leaving the last reader cancels the transfer.');
  const retry = pdfs.read(a, 16, 24, signal());
  await tick();
  server.calls[3].resolve();
  await equal(retry, a.data.slice(16, 24));
  const pending = pdfs.read(a, 24, 32, signal());
  await tick();
  const closed = assert.rejects(pending, { name: 'AbortError' });
  pdfs.close();
  await closed;
  assert.equal(server.calls[4].signal.aborted, true);
  assert.equal(pdfs.retainedBytes, 0);
  await assert.rejects(pdfs.read(a, 0, 8, signal()), { name: 'AbortError' });
  const nextSession = new SessionPdfs(server.request, async () => {});
  const fresh = nextSession.read(a, 0, 8, signal());
  await tick();
  assert.equal(server.calls.length, 6, 'The next session must obtain its own data.');
  server.calls[5].resolve();
  await equal(fresh, a.data.slice(0, 8));
  nextSession.close();
}

{
  // A full file can be slow while a distant preview range is quick.
  const server = storage({ delayed: true });
  const pdfs = new SessionPdfs(server.request, async () => {});
  const first = pdfs.read(a, 0, 8, signal());
  await tick();
  server.calls[0].resolve();
  await equal(first, a.data.slice(0, 8));
  const download = pdfs.read(a, 0, 32, signal());
  await tick();
  assert.deepEqual([server.calls[1].begin, server.calls[1].end], [8, 32]);
  const latePreview = pdfs.read(a, 24, 32, signal());
  await tick();
  assert.deepEqual([server.calls[2].begin, server.calls[2].end], [24, 32],
    'A short preview must not wait for a much longer transfer.');
  server.calls[2].resolve();
  await equal(latePreview, a.data.slice(24));
  assert.equal(server.calls[1].signal.aborted, false);
  server.calls[1].resolve();
  await equal(download, a.data);
  await equal(pdfs.read(a, 0, 32, signal()), a.data);
  assert.equal(server.calls.length, 3, 'After the large transfer completes, subsequent reads are cached.');
  pdfs.close();
}

{
  const server = storage({ validators: false });
  const pdfs = new SessionPdfs(server.request, async () => {});
  await equal(pdfs.read(a, 0, 8, signal()), a.data.slice(0, 8));
  server.files[0].data = b.data;
  await equal(pdfs.read(a, 0, 32, signal()), b.data);
  assert.deepEqual(server.calls.map(({ begin, end }) => [begin, end]), [[0, 8], [0, 32]],
    'Without a validator, open the complete original from one response.');
  await equal(pdfs.read(a, 0, 32, signal()), b.data);
  assert.equal(server.calls.length, 2);
  pdfs.close();
}

{
  const server = storage();
  const pdfs = new SessionPdfs(server.request, async () => {});
  for (const failure of ['unavailable', 'short', 'wrong range']) {
    server.setFault(failure);
    await assert.rejects(pdfs.read(a, 0, 8, signal()));
    assert.equal(pdfs.retainedBytes, 0, 'Failed transfers must not enter the cache.');
  }
  server.setFault(null);
  await equal(pdfs.read(a, 0, 8, signal()), a.data.slice(0, 8));
  server.files[0].data = b.data;
  server.files[0].tag = '"replacement"';
  await assert.rejects(pdfs.read(a, 8, 16, signal()), /PDF changed/);
  assert.equal(pdfs.retainedBytes, 0);
  await equal(pdfs.read(a, 0, 32, signal()), b.data);
  pdfs.close();
}

console.log('PDF session cache: missing ranges, byte identity, shared transfers, short previews during slow downloads, cancellation, retry, version checks, and logout.');
