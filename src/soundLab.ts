// Development page for comparing crate click candidates (sound-lab.html). Not part of the app build.
import { DEFAULT_TICK, TICK_SOUNDS, TICK_STORAGE_KEY, playTick, setTickSound, unlockTick } from './crate/tickSound';

const grid = document.getElementById('grid')!;
const stored = (() => {
  try {
    return localStorage.getItem(TICK_STORAGE_KEY);
  } catch {
    return null;
  }
})();
let inUse = stored ?? DEFAULT_TICK;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Play a run of clicks at the given gaps (ms); `notchAt` marks which one crosses a collection */
async function run(id: string, gaps: number[], notchAt = -1) {
  unlockTick();
  await setTickSound(id);
  await wait(30);
  for (let i = 0; i < gaps.length; i += 1) {
    playTick(i === notchAt);
    await wait(gaps[i]);
  }
  void setTickSound(inUse);
}

const PATTERNS: [string, number[], number?][] = [
  ['한 번', [0]],
  ['천천히 5장', [260, 260, 260, 260, 0]],
  ['빠른 플릭', [45, 45, 50, 55, 62, 72, 85, 100, 125, 160, 210, 0], 6],
  ['컬렉션 넘김', [300, 0], 1],
];

function render() {
  grid.innerHTML = '';
  let group = '';
  for (const sound of TICK_SOUNDS) {
    if (sound.source !== group) {
      group = sound.source;
      const h = document.createElement('h3');
      h.textContent = group;
      h.style.cssText = 'grid-column: 1 / -1; margin: 12px 0 0; font-size: 15px;';
      grid.append(h);
    }
    const card = document.createElement('div');
    card.className = 'card' + (sound.id === inUse ? ' on' : '');
    const tag = sound.id === inUse ? '<span class="tag">지금 크레이트에 적용됨</span>' : '';
    card.innerHTML = `<h2>${sound.name}${tag}</h2><p>${sound.description}</p>`;
    const row = document.createElement('div');
    row.className = 'row';
    for (const [label, gaps, notch] of PATTERNS) {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => void run(sound.id, gaps, notch ?? -1);
      row.append(b);
    }
    const use = document.createElement('button');
    use.className = 'use';
    use.textContent = '이걸로 써 보기';
    use.onclick = () => {
      inUse = sound.id;
      unlockTick();
      void setTickSound(sound.id, true);
      render();
    };
    row.append(use);
    card.append(row);
    grid.append(card);
  }
}

render();
