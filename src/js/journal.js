const journalControls = document.querySelector('.journal-list-controls');

if (journalControls) {
  const toggle = journalControls.querySelector('.journal-control-toggle');
  const toolbar = journalControls.querySelector('.journal-toolbar');
  const options = journalControls.querySelector('.journal-options');
  const header = document.querySelector('#t-header');
  const open = () => toggle.getAttribute('aria-expanded') === 'true';
  const setOpen = value => toggle.setAttribute('aria-expanded', String(value));

  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    const opening = !open();
    setOpen(opening);
    if (!opening) return;
    const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
    const shift = toggle.getBoundingClientRect().top - headerBottom;
    if (shift > 0 && options.getBoundingClientRect().bottom > document.documentElement.clientHeight) {
      window.scrollBy({ top: shift, behavior: 'instant' });
    }
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.key !== 'Escape' || !open() || !toggle.getClientRects().length) return;
    event.preventDefault();
    setOpen(false);
    toggle.focus({ preventScroll: true });
  });
  journalControls.addEventListener('focusout', event => {
    if (event.relatedTarget && !journalControls.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener('pointerdown', event => {
    if (!journalControls.contains(event.target) && open()) setOpen(false);
  }, { passive: true });

  const measure = () => {
    const height = toggle.getBoundingClientRect().height || toolbar.getBoundingClientRect().height;
    document.documentElement.style.setProperty('--journal-toolbar-height', height + 'px');
  };
  const sizes = new ResizeObserver(measure);
  sizes.observe(toggle);
  sizes.observe(toolbar);
  measure();
}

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
