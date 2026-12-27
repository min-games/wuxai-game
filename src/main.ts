import './style.css';
import './inventory.css';
import { Game } from './game';
import { installCharacterScreen } from './character-screen';
import { chapters, type ChapterId } from './chapters';
import { captureJourney, readJourney, resumeJourney, writeJourney } from './journey';
import { vows, type Vow } from './vows';
import { installControls } from './controls';

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const game = new Game(get<HTMLCanvasElement>('game'));
const nav = document.querySelector<HTMLElement>('.chapter-select')!;
const play = get<HTMLButtonElement>('start');
const overlay = get('overlay');
const record = get('record');
const choices = get('vow-choices');
const fresh = get('fresh');
const confirm = get<HTMLDialogElement>('confirm');
const chapterArt = ['silent-pass', 'temple-of-embers', 'moonfall-crossing'];
const invitations = ['Enter the jianghu', 'Enter the temple', 'Walk the quay'];
let saved = readJourney();
let inMemory = false;

for (const chapter of Object.values(chapters)) {
  const button = document.createElement('button');
  button.dataset.chapter = String(chapter.id);
  const thumbnail = document.createElement('img');
  thumbnail.src = './chapters/' + chapterArt[chapter.id - 1] + '.webp';
  thumbnail.alt = '';
  button.innerHTML = `<span><small>Chapter ${chapter.roman}</small>${chapter.title}</span><i aria-hidden="true"></i>`;
  button.prepend(thumbnail);
  button.onclick = () => game.selectChapter(chapter.id);
  nav.append(button);
}

for (const id of Object.keys(vows) as Vow[]) {
  const vow = vows[id];
  const button = document.createElement('button');
  button.dataset.vow = id;
  button.style.setProperty('--vow', vow.color);
  const action = id === 'reed' ? 'Hide the names' : 'Hunt the extortionists';
  button.innerHTML = `<strong>${vow.name}</strong><em>${action}</em><span>${vow.description}</span>`;
  button.onclick = () => game.chooseVow(id);
  choices.append(button);
}

function showSave() {
  const label = get('save-info');
  if (!saved) label.textContent = 'Rest at a red lantern to set your checkpoint.';
  else {
    const level = chapters[saved.chapter];
    const where = saved.finished
      ? 'Complete'
      : saved.checkpoint === 110
        ? 'Chapter entrance'
        : 'Lantern ' + (level.checkpoints.indexOf(saved.checkpoint + 30) + 1);
    const status = inMemory ? 'Storage unavailable · This tab only' : 'Saved on this device';
    label.textContent = `${status} · ${level.title} · ${where}`;
  }
}

function save() {
  if (game.state === 'title') return;
  saved = captureJourney(game);
  inMemory = !writeJourney(saved);
  showSave();
}

let toastTimer: number;
game.onToast = (message) => {
  const toast = get('toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 3200);
};
game.onLocation = (name, objective) => {
  get('location').textContent = name;
  get('objective').textContent = objective;
};

game.onChapter = (id) => {
  document.title = 'Jianghu of Shadows · ' + game.level.title;
  document.body.dataset.chapter = String(id);
  const artwork = nav.querySelector<HTMLImageElement>('button[data-chapter="' + id + '"] img')!;
  overlay.style.setProperty('--cover', 'url("' + artwork.src + '")');
  for (const button of Array.from(nav.querySelectorAll('button'))) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.chapter) === id));
  }
  const first = game.level.locations[0];
  game.onLocation(first.name, first.objective);
  get('toast').classList.remove('visible');
};

function scene(label: string, title: string, copy: string, action: string, detail = '') {
  get('chapter-label').textContent = label;
  get('hanzi').textContent = game.level.chinese;
  get('scene-title').textContent = title;
  get('scene-copy').textContent = copy;
  play.querySelector('span')!.textContent = action;
  record.textContent = detail;
  record.hidden = !detail;
}

game.onState = (state) => {
  document.body.dataset.state = state;
  const playing = state === 'playing';
  const title = state === 'title';
  const choosing = state === 'vow';
  const { chapter, level } = game;
  const canContinue = title && saved?.chapter === chapter;
  nav.hidden = !title;
  get('toolbar').hidden = title;
  get('pause').hidden = !playing && state !== 'paused';
  get('pause').innerHTML = (playing ? 'Pause' : 'Resume') + ' <kbd>Esc</kbd>';
  overlay.hidden = playing;
  choices.hidden = !choosing;
  play.hidden = choosing;
  fresh.hidden = !canContinue;
  game.canvas.inert = !playing;
  if (!playing) get('toast').classList.remove('visible');
  save();
  const stats = `${game.elapsedLabel()} · ${game.deaths} falls · ${game.seals.size}/3 jade seals · Level ${game.progression.level}`;
  switch (state) {
    case 'title': {
      let action = invitations[chapter - 1];
      if (canContinue)
        action = saved!.finished
          ? chapter === 3
            ? 'Read ending'
            : 'View chapter ending'
          : 'Continue journey';
      scene('Chapter ' + level.roman, level.title, level.intro, action);
      return;
    }
    case 'playing':
      game.canvas.focus({ preventScroll: true });
      if (
        game.canvas.getBoundingClientRect().bottom > window.innerHeight ||
        game.canvas.getBoundingClientRect().top < 0
      ) {
        get('stage').scrollIntoView({ block: 'start' });
      }
      return;
    case 'vow':
      scene(
        'Boatwoman Lin',
        'Swear a vow',
        '“That ledger names every boatman who carried refugees across the river. Will you hide their names or bring the men who sold them to justice?”',
        '',
      );
      choices.querySelector('button')!.focus({ preventScroll: true });
      return;
    case 'paused':
      scene(
        'Chapter ' + level.roman,
        'Journey paused',
        game.location || level.title,
        'Resume journey',
        stats,
      );
      break;
    case 'dead':
      scene(
        'Chapter ' + level.roman,
        'Even shadows fall',
        game.rested
          ? 'Rise at the last lantern. Your gear and experience are safe.'
          : 'Return to the chapter entrance. Your gear and experience are safe.',
        'Rise again',
        stats,
      );
      break;
    case 'chapter-complete':
      if (chapter === 1)
        scene(
          'Chapter I complete',
          'Beyond the bell',
          'The bell answers from deep inside the mountain. Past the incense fires, the Ashen Abbot keeps a ledger of broken oaths.',
          'Enter Chapter II',
          stats,
        );
      else
        scene(
          'Chapter II complete',
          'A river of names',
          'Under the temple seal you find a list of boatmen. The Tide Marshal has sent his men to seize them before dawn.',
          'Enter Chapter III',
          stats,
        );
      break;
    case 'won':
      if (game.vow === 'reed')
        scene(
          'Reed Watch · Journey complete',
          'Ink washes away',
          'Lin dips the ledger in the river. By dawn every name has vanished. The boatmen guide one last family to shore, and a new lamp burns in your window.',
          'Journey again',
          stats,
        );
      else
        scene(
          'Storm Herons · Journey complete',
          'The tide turns',
          'Lin reads the Marshal’s accounts to the waiting crowd. His collectors drop their purses on the quay. At dawn, the first ferry in years crosses without paying a toll.',
          'Journey again',
          stats,
        );
      break;
  }
  play.focus({ preventScroll: true });
};

function startFresh(chapter: ChapterId) {
  if (!saved) {
    game.reset(chapter);
    game.start();
    return;
  }
  const wasPlaying = game.state === 'playing';
  if (wasPlaying) game.togglePause();
  get('confirm-title').textContent = 'Start ' + chapters[chapter].title + ' anew?';
  get('confirm-copy').textContent =
    `This replaces your journey in ${chapters[saved.chapter].title}, including equipment, seals and experience. You’ll begin at level 1.`;
  confirm.returnValue = 'cancel';
  confirm.onclose = () => {
    if (confirm.returnValue === 'fresh') {
      game.reset(chapter);
      game.start();
    } else if (wasPlaying && !document.hidden) game.togglePause();
  };
  confirm.showModal();
}

play.onclick = () => {
  if (game.state !== 'title') game.start();
  else if (saved?.chapter === game.chapter) resumeJourney(game, saved);
  else startFresh(game.chapter);
};
fresh.onclick = get('restart').onclick = () => startFresh(game.chapter);
get('chapters').onclick = () => {
  save();
  game.selectChapter(game.chapter);
  play.focus({ preventScroll: true });
};
get('pause').onclick = () => game.togglePause();
window.addEventListener('pagehide', save);
window.addEventListener('keydown', (event) => {
  if (
    event.repeat ||
    event.defaultPrevented ||
    event.altKey ||
    event.metaKey ||
    event.ctrlKey ||
    document.querySelector('dialog[open]') ||
    (event.target as Element)?.closest?.('input,select,textarea')
  )
    return;
  if (game.state === 'vow' && ['Digit1', 'Digit2'].includes(event.code)) {
    event.preventDefault();
    game.chooseVow(event.code === 'Digit1' ? 'reed' : 'heron');
  } else if (
    !overlay.hidden &&
    !play.hidden &&
    event.code === 'Enter' &&
    !(event.target as Element)?.closest?.('button,a')
  )
    play.click();
});

installControls(game);
const updateCharacter = installCharacterScreen(game);
game.onProgress = () => {
  updateCharacter();
  save();
};
game.selectChapter(saved?.chapter ?? 1);
showSave();
