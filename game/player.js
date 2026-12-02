// Lumen Drift — the lantern-ship the player pilots. It glides along the
// bottom of the sky, catches falling shards in its light, and burns out
// when slag rocks hit its hull.

export const SHIP_Y = 528;
export const SHIP_RADIUS = 26;

export class Player {
  constructor(width) {
    this.width = width;
    this.x = width / 2;
    this.y = SHIP_Y;
    this.targetX = this.x;
    this.speed = 620; // pixels per second, keyboard
    this.hull = 3;
    this.shield = false;
    this.invulnerableUntil = 0;
    this.tilt = 0;
    this.flame = 0;
  }

  reset(width) {
    this.width = width;
    this.x = width / 2;
    this.targetX = this.x;
    this.hull = 3;
    this.shield = false;
    this.invulnerableUntil = 0;
    this.tilt = 0;
  }

  /** Steer toward a point (mouse / touch). */
  steerTo(x) {
    this.targetX = Math.max(34, Math.min(this.width - 34, x));
  }

  /** Keyboard drift: -1 left, +1 right, 0 none. */
  drift(dir, dt) {
    this.targetX = Math.max(
      34,
      Math.min(this.width - 34, this.targetX + dir * this.speed * dt),
    );
  }

  update(dt, now) {
    const prev = this.x;
    // Ease toward the target so the ship answers in the same frame but glides.
    this.x += (this.targetX - this.x) * Math.min(1, dt * 18);
    this.tilt = Math.max(-0.35, Math.min(0.35, (this.x - prev) * 0.045));
    this.flame += dt * 9;
  }

  get invulnerable() {
    return performance.now() < this.invulnerableUntil;
  }

  /** A rock hit the ship. Returns 'shield' if the aegis shell absorbed it. */
  takeHit(now) {
    if (this.shield) {
      this.shield = false;
      this.invulnerableUntil = now + 1200;
      return 'shield';
    }
    this.hull -= 1;
    this.invulnerableUntil = now + 1500;
    return 'hull';
  }

  draw(ctx) {
    const blink = this.invulnerable && Math.floor(performance.now() / 90) % 2 === 0;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.tilt);
    if (blink) ctx.globalAlpha = 0.35;

    // Lantern glow.
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 64);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
    glow.addColorStop(1, 'rgba(255, 214, 120, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, Math.PI * 2);
    ctx.fill();

    // Hull: a little brass lantern-ship.
    ctx.fillStyle = '#2b3a6b';
    ctx.strokeStyle = '#ffd678';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(20, 6);
    ctx.lineTo(12, 18);
    ctx.lineTo(-12, 18);
    ctx.lineTo(-20, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // The lamp's warm core.
    const core = ctx.createRadialGradient(0, -2, 1, 0, -2, 13);
    core.addColorStop(0, '#fff6cf');
    core.addColorStop(0.6, '#ffd678');
    core.addColorStop(1, '#ff9d3c');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, -2, 11, 0, Math.PI * 2);
    ctx.fill();

    // Flame flicker under the ship.
    const f = 6 + Math.sin(this.flame) * 3;
    ctx.fillStyle = 'rgba(255, 157, 60, 0.85)';
    ctx.beginPath();
    ctx.moveTo(-6, 20);
    ctx.lineTo(0, 20 + f + 8);
    ctx.lineTo(6, 20);
    ctx.closePath();
    ctx.fill();

    // Aegis shield ring.
    if (this.shield) {
      ctx.strokeStyle = 'rgba(140, 220, 255, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
