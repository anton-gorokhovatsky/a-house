const journalArticles = [...document.querySelectorAll('.journal-reader > article')].map(article => ({
  body: article.querySelector(':scope > .publication-body'),
  progress: article.querySelector(':scope > .journal-progress')
}));

if (journalArticles.length) {
  const header = document.querySelector('#t-header');
  let frame = 0;

  function updateProgress() {
    frame = 0;
    const readingTop = header?.getBoundingClientRect().height ?? 0;
    const readingBottom = document.documentElement.clientHeight;
    const viewport = readingBottom - readingTop;
    const values = journalArticles.map(({ body }) => {
      const { top, bottom, height } = body.getBoundingClientRect();
      if (bottom <= readingBottom) return 100;
      if (top >= readingTop || viewport <= 0) return 0;
      return Math.round(100 * (readingTop - top) / (height - viewport));
    });
    journalArticles.forEach(({ progress }, index) => {
      if (progress.value !== values[index]) progress.value = values[index];
    });
  }

  function scheduleProgress() {
    if (!frame) frame = requestAnimationFrame(updateProgress);
  }

  const sizes = new ResizeObserver(scheduleProgress);
  if (header) sizes.observe(header);
  for (const { body, progress } of journalArticles) {
    progress.hidden = false;
    sizes.observe(body);
  }
  window.addEventListener('scroll', scheduleProgress, { passive: true });
  window.addEventListener('resize', scheduleProgress);
  window.addEventListener('pageshow', scheduleProgress);
  scheduleProgress();
}
