// Lumen Drift — bootstrap, game loop and state machine. The game runs on a
// single canvas: title → playing → paused → game over, with instant
// restarts. Scoring: shard +10 × combo (up to ×5), prism +50 × combo,
// near miss +5, aegis shield free. Missing a shard resets the combo.

import { Player } from './player.js';
import { Sky } from './falling.js';
import { SoundBank } from './audio.js';
import { Screens } from './ui.js';

const WIDTH = 960;
const HEIGHT = 600;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const player = new Player(WIDTH);
const sky = new Sky(WIDTH, HEIGHT);
const sounds = new SoundBank();
const screens = new Screens(WIDTH, HEIGHT);

let state = 'title'; // 'title' | 'playing' | 'paused' | 'over'
let score = 0;
let best = 0;
let lastTime = 0;
let flash = 0; // red flash timer after a hit
let spark = 0; // gold spark timer after a dare

const keys = new Set();

function startGame() {
  player.reset(WIDTH);
  sky.reset();
  score = 0;
  flash = 0;
  spark = 0;
  state = 'playing';
  lastTime = performance.now();
}

function endGame() {
  state = 'over';
  best = Math.max(best, score);
  sounds.gameOver();
}

function applyEvents(events, now) {
  for (const c of events.caught) {
    if (c.kind === 'shard') {
      score += 10 * Math.min(c.combo, 5);
      sounds.catch(c.combo);
    } else if (c.kind === 'prism') {
      score += 50 * Math.min(c.combo, 5);
      sounds.prism();
    } else if (c.kind === 'aegis') {
      player.shield = true;
      sounds.wave();
    }
  }
  if (events.dared > 0) {
    score += 5 * events.dared;
    spark = 0.35;
    sounds.dare();
  }
  if (events.missedShard) {
    // The combo already reset in the sky; nothing else to do.
  }
  if (events.hit) {
    const result = player.takeHit(now);
    flash = 0.3;
    sounds.hit();
    if (result === 'hull' && player.hull <= 0) endGame();
  }
  if (events.waveUp) sounds.wave();
}

function step(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state === 'playing') {
    let dir = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) dir -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) dir += 1;
    if (dir !== 0) player.drift(dir, dt);
    player.update(dt, now);
    const events = sky.update(dt, player);
    applyEvents(events, now);
  }

  // ---- draw ----
  sky.drawBackground(ctx, now);
  if (state !== 'title') sky.drawItems(ctx);
  if (state !== 'title') player.draw(ctx);
  if (state === 'playing' || state === 'paused') {
    screens.drawHud(ctx, score, sky.combo, player.hull, sky.wave, player.shield);
  }
  if (spark > 0) {
    spark -= dt;
    ctx.save();
    ctx.globalAlpha = Math.max(0, spark / 0.35) * 0.5;
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DARING! +5', player.x, player.y - 56);
    ctx.restore();
  }
  if (flash > 0) {
    flash -= dt;
    ctx.save();
    ctx.globalAlpha = Math.max(0, flash / 0.3) * 0.35;
    ctx.fillStyle = '#ff3b30';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }
  if (state === 'title') screens.drawTitle(ctx, best);
  if (state === 'paused') screens.drawPaused(ctx);
  if (state === 'over') {
    screens.drawGameOver(ctx, score, best, sky.wave, sky.catches, sky.bestCombo, sky.dares);
  }

  requestAnimationFrame(step);
}

// ---- input ----
window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  sounds.unlock();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Enter' || e.code === 'Space') {
    if (state === 'title' || state === 'over') startGame();
  }
  if (e.code === 'KeyR' && (state === 'over' || state === 'playing' || state === 'paused')) startGame();
  if (e.code === 'KeyP' && state === 'playing') state = 'paused';
  else if (e.code === 'KeyP' && state === 'paused') {
    state = 'playing';
    lastTime = performance.now();
  }
  if (e.code === 'KeyM') sounds.toggleMute();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function pointerToX(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  return ((clientX - rect.left) / rect.width) * WIDTH;
}

canvas.addEventListener('pointermove', (e) => {
  if (state !== 'playing') return;
  player.steerTo(pointerToX(e));
});
canvas.addEventListener('pointerdown', (e) => {
  sounds.unlock();
  if (state === 'title' || state === 'over') startGame();
  else if (state === 'playing') player.steerTo(pointerToX(e));
});

// ---- screenshot helper: ?shot=title|play|over renders a fixed scene of the
// game's own code so its maker can take honest screenshots of each screen.
function applyShotPreset() {
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (!shot) return;
  if (shot === 'title') {
    state = 'title';
  } else if (shot === 'play') {
    startGame();
    score = 1240;
    sky.wave = 3;
    sky.combo = 3;
    sky.catches = 31;
    player.x = 470;
    player.targetX = 470;
    // A busy mid-game sky, placed by hand so the shot is readable.
    // Spawn real entities, then pin their positions.
    sky.items.length = 0;
    sky.spawnOne();
    sky.spawnOne();
    sky.spawnOne();
    sky.spawnOne();
    sky.spawnOne();
    sky.spawnOne();
    const kinds = ['shard', 'shard', 'slag', 'shard', 'prism', 'slag'];
    const xs = [180, 320, 470, 620, 760, 850];
    const ys = [150, 260, 200, 330, 120, 420];
    sky.items.forEach((it, i) => {
      it.kind = kinds[i % kinds.length];
      it.x = xs[i % xs.length];
      it.y = ys[i % ys.length];
      it.speed = 0;
      it.drift = 0;
    });
  } else if (shot === 'over') {
    startGame();
    score = 4860;
    sky.wave = 7;
    sky.catches = 118;
    sky.bestCombo = 5;
    sky.dares = 9;
    player.hull = 0;
    endGame();
  }
}

// ---- test hook: read-only game state for automated playtests ----
window.__lumen = {
  get state() { return state; },
  get score() { return score; },
  get hull() { return player.hull; },
  get wave() { return sky.wave; },
  get combo() { return sky.combo; },
  get shipX() { return Math.round(player.x); },
  get items() {
    return sky.items.map((i) => ({ kind: i.kind, x: Math.round(i.x), y: Math.round(i.y) }));
  },
};

applyShotPreset();
lastTime = performance.now();
requestAnimationFrame(step);
