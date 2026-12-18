// A page only reads the authenticated original. The worker and its support files live alongside the cabinet.
const engine = new URL('./pdfjs-dist/', import.meta.url);
const chunkSize = 262144;
const pdfType = 'application/pdf';
const cacheLimit = 64 * 1024 * 1024;

const covers = (range, offset) => range.begin <= offset && offset < range.end;

// Only keep authenticated PDF data for the current cabinet session. A Blob
// holds an immutable range and can be shared by the preview and full download.
export class SessionPdfs {
  constructor(request, authorize, limit = cacheLimit) {
    this.request = request;
    this.authorize = authorize;
    this.limit = limit;
    this.files = new Map();
    this.retained = new Map();
    this.retainedBytes = 0;
    this.closed = false;
  }

  check(signal, file) {
    signal.throwIfAborted();
    if (this.closed) throw new DOMException('PDF session closed', 'AbortError');
    if (file?.invalid) throw new Error('PDF changed during download');
  }

  async checkAccess(signal) {
    this.check(signal);
    await this.authorize();
    this.check(signal);
  }

  file(work) {
    const key = work.id + ':' + work.bytes;
    if (!this.files.has(key)) {
      this.files.set(key, { key, id: work.id, bytes: work.bytes, ranges: new Set(), jobs: new Set(), validators: new Map() });
    }
    return this.files.get(key);
  }

  touch(range) {
    const file = this.retained.get(range);
    this.retained.delete(range);
    this.retained.set(range, file);
  }

  forget(range) {
    const file = this.retained.get(range);
    file.ranges.delete(range);
    this.retained.delete(range);
    this.retainedBytes -= range.blob.size;
  }

  remember(file, range) {
    if (range.blob.size > this.limit) return;
    for (const existing of file.ranges) {
      if (existing.begin <= range.begin && existing.end >= range.end) {
        this.touch(existing);
        return;
      }
    }
    for (const existing of file.ranges) {
      if (range.begin <= existing.begin && range.end >= existing.end) this.forget(existing);
    }
    file.ranges.add(range);
    this.retained.set(range, file);
    this.retainedBytes += range.blob.size;
    while (this.retainedBytes > this.limit) this.forget(this.retained.keys().next().value);
  }

  invalidate(file) {
    file.invalid = true;
    for (const job of file.jobs) job.controller.abort();
    for (const range of file.ranges) this.forget(range);
    if (this.files.get(file.key) === file) this.files.delete(file.key);
  }

  close() {
    this.closed = true;
    for (const file of this.files.values()) this.invalidate(file);
  }

  async fetchRange(file, job) {
    const { begin, end, controller } = job;
    const response = await this.request('/storage/v1/object/authenticated/jury-final/' + file.id + '.pdf', {
      range: 'bytes=' + begin + '-' + (end - 1),
      signal: controller.signal
    });
    if (![200, 206].includes(response.status)) throw new Error('Could not read the PDF');
    const blob = await response.blob();
    this.check(controller.signal, file);
    if (blob.type.split(';')[0] !== pdfType) throw new Error('Unexpected PDF content type');
    const entire = response.status === 200;
    const contentRange = response.headers.get('content-range');
    if (blob.size !== (entire ? file.bytes : end - begin) ||
        (!entire && contentRange && contentRange !== 'bytes ' + begin + '-' + (end - 1) + '/' + file.bytes)) {
      throw new Error('Incomplete PDF range');
    }

    // Reject mixed versions if storage exposes a validator for the file.
    const validators = new Map();
    for (const name of ['etag', 'last-modified']) {
      const current = response.headers.get(name);
      if (!current) continue;
      if (file.validators.has(name) && file.validators.get(name) !== current) {
        this.invalidate(file);
        throw new Error('PDF changed during download');
      }
      file.validators.set(name, current);
      validators.set(name, current);
    }

    const range = { begin: entire ? 0 : begin, end: entire ? file.bytes : end, blob, validators };
    this.remember(file, range);
    return range;
  }

  start(file, begin, end) {
    const job = { begin, end, controller: new AbortController(), waiters: 0, settled: false };
    file.jobs.add(job);
    job.promise = this.fetchRange(file, job).finally(() => {
      job.settled = true;
      file.jobs.delete(job);
    });
    job.promise.catch(() => {});
    return job;
  }

  async wait(file, job, signal) {
    this.check(signal, file);
    job.waiters++;
    let abort;
    try {
      return await new Promise((resolve, reject) => {
        abort = () => reject(signal.reason);
        signal.addEventListener('abort', abort, { once: true });
        if (signal.aborted) abort();
        job.promise.then(resolve, reject);
      });
    } finally {
      signal.removeEventListener('abort', abort);
      if (--job.waiters === 0 && !job.settled) {
        file.jobs.delete(job);
        job.controller.abort();
      }
    }
  }

  async original(file, signal) {
    const cached = [...file.ranges].find(range => range.begin === 0 && range.end === file.bytes);
    if (cached) {
      this.touch(cached);
      return cached.blob.slice(0, file.bytes, pdfType);
    }
    const pending = [...file.jobs].find(job => job.begin === 0 && job.end === file.bytes);
    const range = await this.wait(file, pending || this.start(file, 0, file.bytes), signal);
    this.check(signal, file);
    return range.blob.slice(0, file.bytes, pdfType);
  }

  async read(work, begin, end, signal) {
    if (!Number.isSafeInteger(begin) || !Number.isSafeInteger(end) || begin < 0 || begin >= end || end > work.bytes) {
      throw new RangeError('Invalid PDF range');
    }
    await this.checkAccess(signal);
    const file = this.file(work);
    // Keep references needed by this read even if another download evicts
    // them from the shared cache before we reach them.
    const available = new Set([...file.ranges].filter(item => item.begin < end && item.end > begin));
    for (const range of available) this.touch(range);
    const parts = [];
    const used = new Set();
    const whole = begin === 0 && end === file.bytes;
    let offset = begin;
    while (offset < end) {
      this.check(signal, file);
      for (const item of file.ranges) {
        if (item.begin < end && item.end > offset) available.add(item);
      }
      let range = [...available].find(item => covers(item, offset));
      if (range) {
        if (this.retained.has(range)) this.touch(range);
      } else {
        // A short gallery read must not wait for a much longer download:
        // on a slow connection its own request may finish far sooner.
        const shareable = [...file.jobs].filter(item => item.end - item.begin <= end - begin);
        const pending = shareable.find(item => covers(item, offset));
        const gapEnd = Math.min(end, ...[...available, ...shareable]
          .filter(item => item.begin > offset).map(item => item.begin));
        range = await this.wait(file, pending || this.start(file, offset, gapEnd), signal);
        available.add(range);
      }
      this.check(signal, file);
      if (whole) {
        if (range.begin === 0 && range.end === file.bytes) return range.blob.slice(0, file.bytes, pdfType);
        // Without a validator a replaced file cannot safely be assembled
        // from several responses. Obtain one complete original instead.
        if (!range.validators.size) return this.original(file, signal);
        used.add(range);
        const [first, ...others] = used;
        if (![...first.validators].some(([name, value]) => others.every(item => item.validators.get(name) === value))) {
          return this.original(file, signal);
        }
      }
      const next = Math.min(end, range.end);
      parts.push(range.blob.slice(offset - range.begin, next - range.begin));
      offset = next;
    }
    return new Blob(parts, { type: pdfType });
  }
}

export class ProjectSheets {
  constructor(work, pdfs) {
    this.work = work;
    this.pdfs = pdfs;
    this.controller = new AbortController();
    this.failure = new Promise((_, reject) => { this.fail = reject; });
    this.failure.catch(() => {}); // A range may fail between page selections.
  }

  async bytes(begin, end) {
    const signal = AbortSignal.any([this.controller.signal, AbortSignal.timeout(30000)]);
    const blob = await this.pdfs.read(this.work, begin, end, signal);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    signal.throwIfAborted();
    return bytes;
  }

  async open() {
    const [lib, first] = await Promise.all([
      import(new URL('pdf.min.mjs', engine).href),
      this.bytes(0, Math.min(chunkSize, this.work.bytes))
    ]);
    this.controller.signal.throwIfAborted();
    lib.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', engine).href;
    const options = {
      cMapUrl: new URL('cmaps/', engine).href, cMapPacked: true, standardFontDataUrl: new URL('standard_fonts/', engine).href,
      wasmUrl: new URL('wasm/', engine).href, iccUrl: new URL('iccs/', engine).href,
      isEvalSupported: false, enableXfa: false, disableAutoFetch: true, disableStream: true, rangeChunkSize: chunkSize
    };
    if (first.length === this.work.bytes) options.data = first;
    else {
      const transport = new lib.PDFDataRangeTransport(this.work.bytes, first);
      transport.requestDataRange = (begin, end) => {
        this.bytes(begin, end).then(bytes => {
          if (!this.controller.signal.aborted) transport.onDataRange(begin, bytes);
        }).catch(this.fail);
      };
      options.range = transport;
    }
    this.task = lib.getDocument(options);
    this.doc = await Promise.race([this.task.promise, this.failure]);
    return this.doc.numPages;
  }

  async image(number, signal, maxSide = 2000) {
    const page = await Promise.race([this.doc.getPage(number), this.failure]);
    signal.throwIfAborted();
    const size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: maxSide / Math.max(size.width, size.height) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const render = page.render({ canvas, viewport, background: '#fff' });
    const cancel = () => render.cancel();
    signal.addEventListener('abort', cancel, { once: true });
    try {
      await Promise.race([render.promise, this.failure]);
      signal.throwIfAborted();
      return await new Promise((resolve, reject) => canvas.toBlob(blob =>
        blob ? resolve(blob) : reject(new Error('Sheet render failed')), 'image/png'));
    } finally {
      signal.removeEventListener('abort', cancel);
      canvas.width = canvas.height = 0;
      page.cleanup();
    }
  }

  close() {
    this.controller.abort();
    this.fail(new DOMException('Closed', 'AbortError'));
    this.task?.destroy().catch(() => {});
  }
}
