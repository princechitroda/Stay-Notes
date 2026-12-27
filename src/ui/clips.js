/**
 * Plays each silent clip only while it is on screen. A clip can be paused with its button, and stays paused.
 * Nothing is downloaded before its clip is near. With reduced motion, clips wait to be started.
 */
export function createClips(root, { reducedMotion }) {
  const events = new AbortController();
  const label = (video) => {
    const button = video.parentElement.querySelector('[data-clip]');
    button.setAttribute('aria-label', `${video.paused ? 'Play' : 'Pause'}: ${video.getAttribute('aria-label')}`);
    button.toggleAttribute('data-paused', video.paused);
  };
  // A phone saving power may refuse to start a clip by itself: its button still works.
  const play = (video) => video.play().catch(() => label(video));
  const watch = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) target.pause();
        else if (target.dataset.held === undefined) play(target);
      }
    },
    { threshold: 0.35 },
  );
  for (const video of root.querySelectorAll('video')) {
    if (reducedMotion) video.dataset.held = '';
    for (const type of ['play', 'pause']) video.addEventListener(type, () => label(video), { signal: events.signal });
    label(video);
    watch.observe(video);
  }
  root.addEventListener('click', (e) => {
    const button = e.target.closest('[data-clip]');
    if (!button) return;
    const video = button.parentElement.querySelector('video');
    if (video.paused) {
      delete video.dataset.held;
      play(video);
    } else {
      video.dataset.held = '';
      video.pause();
    }
  }, { signal: events.signal });
  return {
    dispose() {
      events.abort();
      watch.disconnect();
    },
  };
}
