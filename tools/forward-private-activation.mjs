// Finalize only the old GitHub Pages address printed on A–Private cards.
// The VPS and other builds keep the working activation form.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium, devices, webkit } from 'playwright-core';

const source = 'https://anton-gorokhovatsky.github.io/a-house/a-private/activate/';
const destination = 'https://194.226.124.9/a-private/activate/';
const file = new URL('../dist/a-private/activate/index.html', import.meta.url);
const engine = process.argv[2];
assert.ok(['chromium', 'webkit'].includes(engine));
assert.match(await readFile(file, 'utf8'), /src="\/a-house\/js\/private-activation\.js/, 'Expected the original Pages form');

await writeFile(file, `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="robots" content="noindex, nofollow, noarchive">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="refresh" content="0;url=${destination}">
  <title>Активация карты A–Private — A–House</title>
</head>
<body>
  <main><p><a href="${destination}">Открыть анкету для активации карты A–Private</a></p></main>
</body>
</html>
`);

// Check the actual file without sending traffic to the live activation service.
const body = await readFile(file, 'utf8');
assert.ok(body.includes(`href="${destination}"`));
assert.doesNotMatch(body, /<(form|script)\b/i);
const browser = engine === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
try {
  for (const javaScriptEnabled of [true, false]) {
    const page = await browser.newPage({ ...(engine === 'webkit' ? devices['iPhone 13'] : {}), javaScriptEnabled });
    const visits = [];
    await page.route('**/*', route => {
      const request = route.request();
      if (!request.isNavigationRequest()) return route.abort();
      visits.push([request.method(), request.url(), request.headers().referer]);
      if (request.url() === source) return route.fulfill({ contentType: 'text/html', body });
      if (request.url() === destination) return route.fulfill({ contentType: 'text/html', body: '<main>OK</main>' });
      return route.abort();
    });
    await page.goto(source, { waitUntil: 'commit' });
    await page.waitForURL(destination, { timeout: 10000 });
    assert.deepEqual(visits, [['GET', source, undefined], ['GET', destination, undefined]]);
    await page.close();
  }
} finally {
  await browser.close();
}
