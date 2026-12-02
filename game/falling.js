// Lumen Drift — everything that falls from the sky: golden star-shards to
// catch, crimson slag rocks to dodge, rare prisms worth a fortune, and the
// aegis shell that grants one free hit. Also the combo, the dare bonus and
// the escalating wave patterns.

export const GROUND_Y = 566;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

let nextId = 1;

class Falling {
  constructor(kind, x, y, speed, drift) {
    this.id = nextId++;
    this.kind = kind; // 'shard' | 'slag' | 'prism' | 'aegis'
    this.x = x;
    this.y = y;
    this.speed = speed;
    this.drift = drift; // horizontal sway speed (zigzag rocks)
    this.phase = Math.random() * Math.PI * 2;
    this.spin = rand(-1.6, 1.6);
    this.angle = 0;
    this.radius = kind === 'prism' ? 15 : kind === 'slag' ? 17 : 13;
    this.dared = false; // already paid its near-miss bonus
    this.dead = false;
  }

  update(dt) {
    this.y += this.speed * dt;
    if (this.drift !== 0) {
      this.x += Math.sin(this.phase + this.y * 0.012) * this.drift * dt;
    }
    this.angle += this.spin * dt;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.kind === 'shard') {
      ctx.rotate(this.angle * 0.4);
      ctx.fillStyle = '#ffd94d';
      ctx.strokeStyle = '#fff3b0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(4, -4);
      ctx.lineTo(13, 0);
      ctx.lineTo(4, 4);
      ctx.lineTo(0, 13);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-13, 0);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (this.kind === 'slag') {
      ctx.rotate(this.angle);
      ctx.fillStyle = '#c23b4e';
      ctx.strokeStyle = '#ff7a6b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const r = i % 2 === 0 ? 17 : 11;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff9d8a';
      ctx.beginPath();
      ctx.arc(-4, -5, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.kind === 'prism') {
      ctx.rotate(this.angle * 0.6);
      const g = ctx.createLinearGradient(-12, -12, 12, 12);
      g.addColorStop(0, '#c9a7ff');
      g.addColorStop(0.5, '#7de3ff');
      g.addColorStop(1, '#ff9de2');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(11, 0);
      ctx.lineTo(0, 15);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // aegis shell: a pale blue ring with a bright heart.
      ctx.strokeStyle = '#8cdcff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#dff6ff';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export class Sky {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.items = [];
    this.spawnTimer = 0;
    this.wave = 1;
    this.waveClock = 0;
    this.catches = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.dares = 0;
    this.stars = [];
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: rand(0.6, 2),
        tw: rand(0, Math.PI * 2),
      });
    }
  }

  reset() {
    this.items = [];
    this.spawnTimer = 0;
    this.wave = 1;
    this.waveClock = 0;
    this.catches = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.dares = 0;
  }

  /** Difficulty for the current wave. */
  get pace() {
    return {
      interval: Math.max(0.34, 0.95 - this.wave * 0.07),
      fallSpeed: 150 + this.wave * 22,
      slagChance: Math.min(0.48, 0.22 + this.wave * 0.03),
    };
  }

  spawnOne() {
    const p = this.pace;
    const roll = Math.random();
    let kind = 'shard';
    if (roll < 0.045) kind = 'prism';
    else if (roll < 0.075) kind = 'aegis';
    else if (roll < 0.075 + p.slagChance) kind = 'slag';
    const zigzag = kind === 'slag' && this.wave >= 3 && Math.random() < 0.4;
    const item = new Falling(
      kind,
      rand(30, this.width - 30),
      -24,
      p.fallSpeed * rand(0.85, 1.25),
      zigzag ? rand(40, 90) * (Math.random() < 0.5 ? -1 : 1) : 0,
    );
    this.items.push(item);
    // Wave 4+ sometimes drops a burst of shards together.
    if (kind === 'shard' && this.wave >= 4 && Math.random() < 0.25) {
      for (let i = 0; i < 2; i++) {
        this.items.push(new Falling('shard', rand(30, this.width - 30), -24 - i * 34, p.fallSpeed * rand(0.85, 1.2), 0));
      }
    }
  }

  /**
   * Advance the sky one frame. Returns the events of this frame for the
   * main loop to score and sound: catches, hits, dares, misses, wave-ups.
   */
  update(dt, player) {
    const events = { caught: [], hit: false, dared: 0, missedShard: false, waveUp: false };
    this.waveClock += dt;
    if (this.waveClock >= 20) {
      this.waveClock = 0;
      this.wave += 1;
      events.waveUp = true;
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnOne();
      this.spawnTimer = this.pace.interval * rand(0.7, 1.3);
    }

    for (const item of this.items) {
      item.update(dt);
      const dx = item.x - player.x;
      const dy = item.y - player.y;
      const dist = Math.hypot(dx, dy);
      const touch = dist < item.radius + 24;

      if (touch && !player.invulnerable) {
        if (item.kind === 'shard') {
          item.dead = true;
          this.combo += 1;
          this.bestCombo = Math.max(this.bestCombo, this.combo);
          this.catches += 1;
          events.caught.push({ kind: 'shard', combo: this.combo });
        } else if (item.kind === 'prism') {
          item.dead = true;
          this.combo += 1;
          this.bestCombo = Math.max(this.bestCombo, this.combo);
          this.catches += 1;
          events.caught.push({ kind: 'prism', combo: this.combo });
        } else if (item.kind === 'aegis') {
          item.dead = true;
          events.caught.push({ kind: 'aegis', combo: this.combo });
        } else {
          item.dead = true;
          events.hit = true;
          this.combo = 0;
        }
        continue;
      }

      // Dare bonus: a slag rock that sweeps close past the ship without
      // touching it pays for the risk, once per rock.
      if (
        item.kind === 'slag' && !item.dared &&
        Math.abs(dy) < 30 && Math.abs(dx) < 64 && Math.abs(dx) > 26
      ) {
        item.dared = true;
        this.dares += 1;
        events.dared += 1;
      }

      // It hit the ground.
      if (item.y > GROUND_Y + 20) {
        item.dead = true;
        if (item.kind === 'shard') {
          this.combo = 0;
          events.missedShard = true;
        }
      }
    }
    this.items = this.items.filter((i) => !i.dead);
    return events;
  }

  drawBackground(ctx, now) {
    // Night sky gradient.
    const g = ctx.createLinearGradient(0, 0, 0, this.height);
    g.addColorStop(0, '#0a1030');
    g.addColorStop(0.6, '#101a45');
    g.addColorStop(1, '#1a1440');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.width, this.height);

    // Twinkling stars.
    for (const s of this.stars) {
      const a = 0.35 + 0.45 * Math.abs(Math.sin(now / 900 + s.tw));
      ctx.fillStyle = `rgba(210, 226, 255, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant moon, kept below the HUD row.
    const moon = ctx.createRadialGradient(840, 180, 8, 840, 180, 46);
    moon.addColorStop(0, 'rgba(255, 246, 200, 0.95)');
    moon.addColorStop(0.55, 'rgba(255, 240, 180, 0.35)');
    moon.addColorStop(1, 'rgba(255, 240, 180, 0)');
    ctx.fillStyle = moon;
    ctx.beginPath();
    ctx.arc(840, 180, 46, 0, Math.PI * 2);
    ctx.fill();

    // Ground: a soft glowing ridge.
    ctx.fillStyle = '#0d0f24';
    ctx.fillRect(0, GROUND_Y, this.width, this.height - GROUND_Y);
    ctx.fillStyle = 'rgba(255, 214, 120, 0.25)';
    ctx.fillRect(0, GROUND_Y, this.width, 2);
  }

  drawItems(ctx) {
    for (const item of this.items) item.draw(ctx);
  }
}
