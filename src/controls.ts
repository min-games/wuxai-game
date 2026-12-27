import type { Game } from './game';

export function installControls(game: Game) {
  const stage = document.getElementById('stage')!;
  const fullscreen = document.getElementById('fullscreen')!;
  const sound = document.getElementById('sound')!;
  const music = document.getElementById('music')!;
  const guide = document.querySelector<HTMLDialogElement>('#guide-dialog')!;
  const refocus = () => {
    if (game.state === 'playing') game.canvas.focus({ preventScroll: true });
  };
  function reflectFullscreen() {
    const expanded = !!document.fullscreenElement || stage.classList.contains('expanded');
    const label = expanded ? 'Exit fullscreen' : 'Enter fullscreen';
    fullscreen.setAttribute('aria-label', label);
    fullscreen.title = label;
    fullscreen.querySelector('use')!.setAttribute('href', expanded ? '#shrink' : '#expand');
    refocus();
  }
  fullscreen.onclick = async () => {
    if (stage.classList.contains('expanded')) stage.classList.remove('expanded');
    else if (document.fullscreenElement) await document.exitFullscreen();
    else {
      try {
        await stage.requestFullscreen();
      } catch {
        stage.classList.add('expanded');
      }
    }
    reflectFullscreen();
  };
  document.addEventListener('fullscreenchange', reflectFullscreen);

  document.getElementById('guide')!.onclick = () => {
    const resume = game.state === 'playing';
    if (resume) game.togglePause();
    guide.onclose = () => {
      if (resume && game.state === 'paused' && !document.hidden) game.togglePause();
    };
    guide.showModal();
  };
  document.getElementById('close-guide')!.onclick = () => guide.close();
  guide.onclick = (event) => {
    if (event.target === guide) guide.close();
  };

  sound.onclick = () => {
    try {
      game.audio.enabled = !game.audio.enabled;
      if (game.audio.enabled) game.audio.play(670, 0.18);
    } catch {
      game.audio.enabled = false;
      game.onToast('Sound effects are unavailable in this browser.');
    }
    sound.setAttribute('aria-pressed', String(game.audio.enabled));
    sound.title = game.audio.enabled ? 'Sound effects on' : 'Sound effects off';
    document.getElementById('volume-mark')!.setAttribute('href', game.audio.enabled ? '#waves' : '#muted');
    refocus();
  };

  const track = new Audio();
  track.preload = 'none';
  track.loop = true;
  track.volume = 0.4;
  track.src = './mountain-road.mp3';
  function setMusic(enabled: boolean) {
    music.setAttribute('aria-pressed', String(enabled));
    music.title = enabled ? 'Music on' : 'Music off';
    if (!enabled || document.hidden) track.pause();
    else
      void track.play().catch((error) => {
        if (error.name === 'AbortError') return;
        setMusic(false);
        game.onToast('Music could not be played.');
      });
  }
  music.onclick = () => {
    setMusic(music.getAttribute('aria-pressed') !== 'true');
    refocus();
  };
  document.addEventListener('visibilitychange', () =>
    setMusic(music.getAttribute('aria-pressed') === 'true'),
  );

  for (const button of Array.from(stage.querySelectorAll<HTMLButtonElement>('[data-key]'))) {
    const key = button.dataset.key!;
    let active: number | undefined;
    button.onpointerdown = (event) => {
      if (event.button !== 0 || active !== undefined || game.state !== 'playing') return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      active = event.pointerId;
      button.classList.add('pressed');
      game.press(key);
    };
    button.onpointerup =
      button.onpointercancel =
      button.onlostpointercapture =
        (event) => {
          if (event.pointerId !== active) return;
          active = undefined;
          button.classList.remove('pressed');
          game.release(key);
        };
    button.onclick = (event) => {
      if (event.detail === 0 && game.state === 'playing') {
        game.press(key);
        game.release(key);
      }
    };
  }
}
