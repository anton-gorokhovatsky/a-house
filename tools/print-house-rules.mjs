import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const source = new URL('../src/pages/rules.html', import.meta.url);
const directory = new URL('../media/rental/house/', import.meta.url);
const target = new URL('club-space-rules.pdf', directory);
const content = await readFile(source, 'utf8');
const title = 'Правила пользования клубным пространством A–House';
const canonical = 'https://ahouseproject.com/rules';
const browser = await chromium.launch({ channel: 'chrome' });

try {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${title}</title>
    <style>
      body { margin: 0; color: #171717; font: 10.5pt/1.43 Arial, sans-serif; }
      h1, h2 { font-family: Georgia, serif; font-weight: normal; break-after: avoid; }
      h1 { font-size: 27pt; line-height: 1.12; margin: 0 0 8pt; }
      h2 { font-size: 16pt; line-height: 1.18; margin: 17pt 0 6pt; }
      p, ul, ol { margin: 0 0 6pt; orphans: 3; widows: 3; }
      ul, ol { padding-left: 18pt; }
      li { margin: 0 0 3pt; }
      a { color: inherit; }
      header p { color: #505050; font-size: 9pt; }
    </style></head><body>${content}</body></html>`);
  await page.locator('header').evaluate((header, href) => {
    const line = document.createElement('p');
    const link = document.createElement('a');
    link.href = href;
    link.textContent = 'ahouseproject.com/rules';
    line.append('Действующая редакция на сайте A–House — ', link);
    header.append(line);
  }, canonical);
  await mkdir(directory, { recursive: true });
  await page.pdf({
    path: fileURLToPath(target),
    format: 'A4',
    margin: { top: '18mm', right: '20mm', bottom: '19mm', left: '20mm' },
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;padding:0 20mm;font:9px Arial,sans-serif;color:#505050;text-align:right"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
    tagged: true,
    outline: true,
  });
} finally {
  await browser.close();
}
