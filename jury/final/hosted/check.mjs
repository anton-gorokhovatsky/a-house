import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { chromium, devices, webkit } from 'playwright-core';
import { cabinetAssets, contestFonts } from '../assets.mjs';
import { loginAttemptNonce, loginAttemptTag } from './login-attempt.mjs';

const [site, privateSetup, privateMaterials] = process.argv.slice(2);
assert.ok(site, 'Pass a built directory or a live URL.');
const live = Boolean(privateSetup);
const fixtureOrigin = 'https://aaaaaaaaaaaaaaaaaaaa.supabase.co';
const files = new Map([
  ['index.html', 'text/html'], ...Array.from(cabinetAssets, ([name, asset]) => [name, asset.type]),
  ['views.js', 'text/javascript'], ['config.js', 'text/javascript'], ['cabinet.js', 'text/javascript'], ['voting.js', 'text/javascript'], ['gallery.js', 'text/javascript'], ['sheets.js', 'text/javascript'], ['ranking.js', 'text/javascript'],
  ['criteria.js', 'text/javascript'], ['typography.js', 'text/javascript'], ['login-attempt.js', 'text/javascript']
]);
let server;
let url = site;
if (!/^https?:\/\//.test(site)) {
  server = http.createServer(async (request, response) => {
    const name = new URL(request.url, 'http://local').pathname.slice(1) || 'index.html';
    if (!files.has(name) && !/^pdfjs-[0-9.]+\/(?:(?:cmaps|iccs|wasm|standard_fonts)\/)?[\w.-]+$/.test(name)) return response.writeHead(404).end();
    response.writeHead(200, { 'content-type': files.get(name) || (/\.m?js$/.test(name) ? 'text/javascript' : name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream') });
    response.end(await readFile(path.join(site, name)));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = 'http://127.0.0.1:' + server.address().port + '/';
}

const readJson = async filename => JSON.parse(await readFile(filename, 'utf8'));
const juror = live ? (await readJson(path.join(privateSetup, 'jurors.json')))[0]
  : { login: 'jury-01', password: 'synthetic-review-Aa1!' };
const fixtureBackupPassword = 'synthetic-backup-Aa1!';
const fixturePdf = await readFile(new URL('./test/sheets.pdf', import.meta.url));

// Preserve the fixture's page objects, adding only whitespace before its
// cross-reference table so the gallery genuinely needs several PDF ranges.
function paddedPdf(length) {
  const offset = Number(/startxref\s+(\d+)/.exec(fixturePdf.toString('latin1'))[1]);
  const padding = Buffer.alloc(length, 32);
  padding[padding.length - 1] = 10;
  const tail = fixturePdf.subarray(offset).toString('latin1')
    .replace(/startxref\s+\d+/, 'startxref\n' + (offset + padding.length));
  return Buffer.concat([fixturePdf.subarray(0, offset), padding, Buffer.from(tail, 'latin1')]);
}
const smallPdf = paddedPdf(3 * 262144);
const largePdf = paddedPdf(5 * 262144);
const fixtureDocuments = new Map();
const works = live ? (await readJson(path.join(privateMaterials, 'catalogue.json'))).works
  : Array.from({ length: 15 }, (_, index) => {
    const id = (index + 1).toString(16).padStart(24, '0');
    const pdf = index === 14 ? largePdf : smallPdf;
    fixtureDocuments.set(id, pdf);
    return { id, title: 'Работа ' + (index + 1), bytes: pdf.length };
  });
const smallest = works.reduce((a, b) => a.bytes < b.bytes ? a : b);
const largest = works.reduce((a, b) => a.bytes > b.bytes ? a : b);
const last = works.at(-1);

async function checkLoginTypography(page) {
  const title = await page.locator('.hero h1').evaluate(async heading => {
    await document.fonts.ready;
    const logo = document.querySelector('.hero img').getBoundingClientRect();
    const subtitle = document.querySelector('.cover-subtitle');
    const words = Array.from(heading.childNodes).filter(node => node.nodeType === Node.TEXT_NODE);
    const walker = document.createTreeWalker(document.querySelector('.login-card h2'), NodeFilter.SHOW_TEXT);
    const titleWords = [];
    for (let node; (node = walker.nextNode());) {
      for (const match of node.textContent.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        titleWords.push(range.getClientRects().length);
      }
    }
    return {
      fonts: [...document.fonts].filter(face => face.status === 'loaded').map(face => face.family.replace(/["']/g, '')).sort(),
      formWords: titleWords,
      subtitleFits: subtitle.scrollWidth <= subtitle.clientWidth && document.documentElement.scrollWidth <= innerWidth,
      words: words.map(node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        const rects = range.getClientRects();
        return { lines: rects.length, offset: (rects[0].left + rects[0].right - logo.left - logo.right) / 2 };
      })
    };
  });
  assert.ok(['MTS Compact', 'MTS Extended'].every(face => title.fonts.includes(face)), 'Load both original contest typefaces.');
  assert.deepEqual(title.words.map(word => word.lines), [1, 1], 'Each word of the contest title must fit on one line.');
  assert.equal(title.formWords.length, 3);
  assert.ok(title.subtitleFits, 'The contest subtitle must fit the column without horizontal scrolling.');
  assert.ok(title.formWords.every(lines => lines === 1), 'The sign-in heading should wrap between words.');
  assert.ok(title.words.every(word => Math.abs(word.offset) <= 2), 'Centre both words beneath the logo.');
}

async function useFixture(context, fault) {
  await context.route(fixtureOrigin + '/**', async route => {
    const request = route.request();
    const endpoint = new URL(request.url());
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'apikey, authorization, content-type, x-client-info, range',
      'access-control-expose-headers': 'content-range, etag'
    };
    const reply = options => route.fulfill({ ...options, headers: { ...cors, ...options.headers } });
    if (request.method() === 'OPTIONS') return reply({ status: 204 });
    if (endpoint.pathname === '/auth/v1/token') {
      const data = request.postDataJSON();
      if (endpoint.searchParams.get('grant_type') === 'refresh_token') {
        fault.refreshes++;
        return data.refresh_token === 'fixture-refresh' && !fault.revoked
          ? reply({ json: { access_token: 'fixture-token', refresh_token: 'fixture-refresh', expires_in: 3600,
            user: { id: '00000000-0000-4000-8000-000000000001' } } })
          : reply({ status: 400, json: {} });
      }
      fault.passwordAttempts.push({ email: data.email, tag: request.headers()['x-client-info'] });
      const success = (data.email === 'jury-01@jury.example.com' && data.password === juror.password) ||
        (data.email === 'jury-01+backup@jury.example.com' && data.password === fixtureBackupPassword);
      return success ? reply({ json: { access_token: 'fixture-token', refresh_token: 'fixture-refresh', expires_in: 3600,
        user: { id: '00000000-0000-4000-8000-000000000001' } } })
        : reply({ status: 400, json: { error_code: 'invalid_credentials' } });
    }
    if (request.headers().authorization !== 'Bearer fixture-token') return reply({ status: 403 });
    if (endpoint.pathname === '/rest/v1/jury_works') {
      return fault.unavailable ? reply({ status: 503 }) : reply({ json: works });
    }
    if (endpoint.pathname.startsWith('/storage/v1/object/authenticated/')) {
      const id = endpoint.pathname.split('/').at(-1).replace(/\.pdf$/, '');
      const pdf = fixtureDocuments.get(id);
      if (!pdf) return reply({ status: 404 });
      const range = /^bytes=(\d+)-(\d+)$/.exec(request.headers().range || '');
      const begin = range ? Number(range[1]) : 0;
      const end = range ? Number(range[2]) + 1 : pdf.length;
      assert.ok(begin < end && end <= pdf.length);
      fault.pdfReads.push({ id, begin, end });
      return reply({ status: range ? 206 : 200, contentType: 'application/pdf',
        headers: { etag: '"fixture-' + id + '"', ...(range ? { 'content-range': 'bytes ' + begin + '-' + (end - 1) + '/' + pdf.length } : {}) },
        body: pdf.subarray(begin, end) });
    }
    if (endpoint.pathname === '/auth/v1/logout') return reply({ status: 204 });
    return reply({ status: 404 });
  });
}

try {
  const channel = process.env.JURY_CHROMIUM_CHANNEL || 'chrome';
  for (const profile of [
    { name: 'iPhone 13 WebKit', engine: webkit, options: {}, screen: devices['iPhone 13'], touch: true, work: smallest },
    { name: channel === 'chrome' ? 'Chrome' : 'Chromium', engine: chromium, options: { channel },
      screen: { viewport: { width: 1440, height: 900 } }, touch: false, work: largest }
  ]) {
    const browser = await profile.engine.launch(profile.options);
    try {
      const context = await browser.newContext(profile.screen);
      const fault = { refreshes: 0, unavailable: false, revoked: false, passwordAttempts: [], pdfReads: [] };
      if (!live) await useFixture(context, fault);
      const page = await context.newPage();
      const fontRequests = new Set();
      page.on('request', request => {
        if (request.resourceType() === 'font' || /\.woff2?$/.test(new URL(request.url()).pathname)) {
          fontRequests.add(request.url());
        }
      });
      if (!live) await page.addInitScript(() => {
        const create = URL.createObjectURL.bind(URL);
        URL.createObjectURL = blob => {
          if (blob.type === 'application/pdf') {
            window.fixturePdfChecksum = blob.arrayBuffer().then(async bytes =>
              Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
                value => value.toString(16).padStart(2, '0')).join(''));
          }
          return create(blob);
        };
      });
      const activate = locator => profile.touch ? locator.tap() : locator.press('Enter');
      const heading = page.locator('main h1');
      const button = name => page.getByRole('button', { name, exact: true });
      const filling = async password => {
        await page.getByLabel('Логин', { exact: true }).fill(juror.login);
        await page.getByLabel('Пароль', { exact: true }).fill(password);
        await activate(button('Войти'));
      };
      await page.goto(url + '#work/' + profile.work.id);
      await button('Войти').waitFor();
      await checkLoginTypography(page);
      const css = await page.locator('link[rel="stylesheet"]').evaluate(link => link.href);
      assert.equal(new URL(css).origin, new URL(page.url()).origin);
      assert.deepEqual(fontRequests, new Set(contestFonts.map(file => new URL(file, css).href)),
        'Load both contest fonts directly from the jury site.');
      if (profile.touch) {
        const original = page.viewportSize();
        await page.setViewportSize({ width: 320, height: 568 });
        await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), '32px');
        await checkLoginTypography(page);
        await page.evaluate(() => { document.documentElement.style.removeProperty('font-size'); });
        await page.setViewportSize(original);
      }
      assert.equal(await page.locator('.work-link').count(), 0);
      if (process.env.JURY_QA_SCREENSHOTS && !live) {
        await page.screenshot({ path: path.join(process.env.JURY_QA_SCREENSHOTS, profile.name + '-login.png') });
      }
      await filling('incorrect');
      await page.getByRole('alert').waitFor();
      assert.equal(await page.getByLabel('Логин', { exact: true }).inputValue(), juror.login);
      assert.equal(await page.getByLabel('Пароль', { exact: true }).inputValue(), 'incorrect');
      if (!live) {
        const [primary, backup] = fault.passwordAttempts;
        assert.equal(fault.passwordAttempts.length, 2);
        assert.equal(backup.email, 'jury-01+backup@jury.example.com');
        const nonce = loginAttemptNonce(primary.tag);
        assert.ok(nonce);
        assert.equal(primary.tag, await loginAttemptTag(juror.login, nonce));
        assert.equal(backup.tag, primary.tag);
      }
      await filling(juror.password);
      const open = button('Открыть PDF');
      await open.waitFor({ timeout: 20000 });
      if (!live) {
        assert.equal(fault.passwordAttempts.length, 3);
        assert.notEqual(fault.passwordAttempts[2].tag, fault.passwordAttempts[0].tag);
      }
      assert.ok((await heading.textContent()) === profile.work.title);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (process.env.JURY_QA_SCREENSHOTS && !live) {
        await page.screenshot({ path: path.join(process.env.JURY_QA_SCREENSHOTS, profile.name + '-work.png') });
      }

      await page.reload();
      await open.waitFor();
      assert.equal(await heading.textContent(), profile.work.title);
      if (!live) {
        const expire = () => page.evaluate(() => {
          const key = 'jury.session.v1/https://aaaaaaaaaaaaaaaaaaaa.supabase.co';
          const saved = JSON.parse(sessionStorage.getItem(key));
          saved.validUntil = 0;
          sessionStorage.setItem(key, JSON.stringify(saved));
        });
        await expire();
        fault.unavailable = true;
        await page.reload();
        await button('Повторить загрузку').waitFor();
        assert.equal(fault.refreshes, 1);
        fault.unavailable = false;
        await activate(button('Повторить загрузку'));
        await open.waitFor();
        assert.equal(await heading.textContent(), profile.work.title);
        await expire();
        fault.revoked = true;
        await page.reload();
        await page.getByRole('alert').waitFor();
        assert.equal(await page.locator('#open-pdf').count(), 0);
        fault.revoked = false;
        fault.pdfReads.length = 0;
        await filling(fixtureBackupPassword);
        await open.waitFor();
        const [primary, backup] = fault.passwordAttempts.slice(3);
        assert.equal(fault.passwordAttempts.length, 5);
        assert.ok(loginAttemptNonce(primary.tag));
        assert.equal(backup.tag, primary.tag);
      }
      const previewReady = async () => {
        await page.waitForFunction(() => {
          const img = document.querySelector('.sheet-preview img');
          return img?.complete && img.naturalWidth > 0;
        }, undefined, { timeout: 30000 });
        await page.locator('.sheet-preview img').first().evaluate(async img => {
          await img.decode();
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
      };
      const pdfReads = () => fault.pdfReads.filter(call => call.id === profile.work.id);
      const received = () => pdfReads().reduce((sum, call) => sum + call.end - call.begin, 0);
      const checksum = !live && createHash('sha256').update(fixtureDocuments.get(profile.work.id)).digest('hex');
      async function openFull() {
        let opened;
        const opening = new Promise(resolve => { opened = resolve; });
        const watched = [];
        const watch = tab => {
          const downloaded = () => opened('download');
          const navigated = frame => { if (frame.url().startsWith('blob:')) opened('browser PDF viewer'); };
          tab.on('download', downloaded);
          tab.on('framenavigated', navigated);
          watched.push({ tab, downloaded, navigated });
        };
        watch(page);
        context.on('page', watch);
        try {
          await activate(open);
          await open.waitFor({ timeout: 90000 });
          const variant = await Promise.race([
            opening,
            page.locator('#pdf-link').waitFor({ timeout: 15000 }).then(() => 'browser link to PDF')
          ]);
          if (!live) assert.equal(await page.evaluate(() => window.fixturePdfChecksum), checksum, 'Open the byte-identical original.');
          return variant;
        } finally {
          context.off('page', watch);
          for (const { tab, downloaded, navigated } of watched) {
            tab.off('download', downloaded);
            tab.off('framenavigated', navigated);
          }
        }
      }

      if (!live) {
        await previewReady();
        assert.ok(received() > 0 && received() < profile.work.bytes, 'The gallery must still load only needed PDF ranges.');
        if (process.env.JURY_QA_SCREENSHOTS) await page.screenshot({
          path: path.join(process.env.JURY_QA_SCREENSHOTS, profile.name + '-pdf-ready.png')
        });
      }
      const variant = await openFull();
      if (!live) {
        assert.equal(received(), profile.work.bytes, 'Preview and full PDF together transfer every byte only once.');
        assert.ok(pdfReads().length > 1, 'Exercise the partial download path.');
      }

      const other = last.id === profile.work.id ? works[0] : last;
      await activate(page.getByRole('link', { name: 'К списку работ' }));
      await page.locator('.work-link').first().waitFor();
      assert.equal(await page.locator('.work-link').count(), 15);
      await activate(page.locator('a[id="' + other.id + '"]'));
      await open.waitFor();
      if (!live) await previewReady();
      await activate(page.getByRole('link', { name: 'К списку работ' }));
      await page.waitForFunction(id => document.activeElement.id === id, other.id);
      if (!live) {
        const reads = pdfReads().length;
        await activate(page.locator('a[id="' + profile.work.id + '"]'));
        await previewReady();
        await openFull();
        assert.equal(pdfReads().length, reads, 'Returning to a work and opening its PDF requires no repeated transfer.');
        console.log(profile.name + ': preview + original, ' + received() + ' bytes transferred, return + original, 0 additional bytes.');
      }
      await activate(button('Выйти'));
      await button('Войти').waitFor();
      assert.equal(await page.locator('.work-link').count(), 0);
      if (!live) {
        const reads = pdfReads().length;
        await filling(fixtureBackupPassword);
        await previewReady();
        assert.ok(pdfReads().length > reads, 'A new sign-in must download its own PDF data.');
        await activate(button('Выйти'));
        await button('Войти').waitFor();
      }
      await page.reload();
      await button('Войти').waitFor();
      assert.equal(await page.locator('.work-link, #open-pdf').count(), 0);
      console.log(profile.name + ': login, 15 works, ' + variant + ', return and logout.');
    } finally {
      await browser.close();
    }
  }
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
}
