for (const note of document.querySelectorAll('[data-video-note]')) {
  const video = note.querySelector('video');
  const button = note.querySelector('button');
  const status = note.querySelector('[role="status"]');
  function syncButton() {
    const playing = !video.paused && !video.ended && !video.error;
    const action = playing ? 'Приостановить видео' : video.ended ? 'Смотреть ещё раз' : 'Смотреть видео';
    button.setAttribute('aria-label', action);
    button.toggleAttribute('data-playing', playing);
  }

  function playbackError() {
    status.textContent = 'Не удалось воспроизвести видео. Попробуйте ещё раз.';
    syncButton();
  }

  button.addEventListener('click', () => {
    if (!video.paused && !video.ended && !video.error) {
      video.pause();
      return;
    }
    status.textContent = '';
    if (video.error) video.load();
    if (video.ended) video.currentTime = 0;
    video.play().catch(error => {
      if (error.name !== 'AbortError') playbackError();
    });
  });
  for (const event of ['play', 'pause', 'ended']) video.addEventListener(event, syncButton);
  video.addEventListener('error', playbackError);
  syncButton();
  button.hidden = false;
  video.controls = false;
}
