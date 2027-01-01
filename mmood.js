(() => {
  const player = document.getElementById('mSound');
  const play = player.querySelector('.mood-launch');
  const display = player.querySelector('.mood-display');
  const name = display.querySelector('.mood-display-bottom');
  const list = document.getElementById('mood-list');
  let widget, ready = false, playing = false, fallback, revision = 0;

  function expand(open) {
    list.hidden = !open;
    display.setAttribute('aria-expanded', String(open));
    display.querySelector('small').textContent = open ? 'SoundCloud ▾' : 'SoundCloud ▴';
  }
  function setPlaying(value) {
    clearTimeout(fallback);
    playing = value;
    play.textContent = value ? 'Ⅱ' : '▶';
    play.setAttribute('aria-label', value ? 'Pause mMood' : 'Play mMood');
  }
  function refreshTitle() {
    const request = ++revision;
    widget.getCurrentSound(sound => {
      if (request !== revision || !sound?.title) return;
      name.textContent = sound.title;
      display.title = sound.title + ' · Show or hide playlist';
    });
  }
  display.addEventListener('click', () => expand(list.hidden));
  play.addEventListener('click', () => {
    if (!ready) return expand(true);
    clearTimeout(fallback);
    // Some mobile browsers require the first tap inside the native player.
    fallback = setTimeout(() => expand(true), 2500);
    if (playing) widget.pause();
    else widget.play();
  });
  const api = document.createElement('script');
  api.src = 'https://w.soundcloud.com/player/api.js';
  api.onload = () => {
    widget = SC.Widget(list.querySelector('iframe'));
    const events = SC.Widget.Events;
    widget.bind(events.READY, () => {
      ready = true;
      refreshTitle();
      widget.isPaused(paused => setPlaying(!paused));
    });
    widget.bind(events.PLAY, () => {
      setPlaying(true);
      refreshTitle();
    });
    widget.bind(events.PAUSE, () => setPlaying(false));
    widget.bind(events.FINISH, () => setPlaying(false));
    widget.bind(events.ERROR, () => {
      revision++;
      setPlaying(false);
      name.textContent = 'Track unavailable · Choose another';
    });
  };
  document.head.append(api);
})();
