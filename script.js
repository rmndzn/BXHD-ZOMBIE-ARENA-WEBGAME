'use strict';
/*
 * ================================================================
 *  BOXHEAD: ZOMBIE ARENA
 *  A 1:1-inspired browser clone of Boxhead (Y8 version)
 *  Top-down zombie shooter · Wave-based · OOP architecture
 *
 *  Controls:
 *    WASD / Arrows — Move
 *    Mouse         — Aim
 *    Left Click    — Shoot
 *    1–4           — Switch weapon
 *    R             — Reload
 *    ESC           — Pause / Resume
 * ================================================================
 */

// ================================================================
//  CONSTANTS & MAP
// ================================================================

const TILE  = 40;        // pixels per tile
const COLS  = 22;        // map columns
const ROWS  = 15;        // map rows
const CVS_W = COLS * TILE; // 880
const CVS_H = ROWS * TILE; // 600

// Tile types
const T_FLOOR = 0;
const T_WALL  = 1;
const T_CRATE = 2;

/*
 * Map layout. Mirror-symmetric for fair play.
 * 0 = floor, 1 = brick wall, 2 = wooden crate
 */
const MAP = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,1],
  [1,0,0,2,0,0,1,1,1,0,0,0,0,1,1,1,0,0,0,2,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1],
  [1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1],
  [1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1],
  [1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1],
  [1,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,0,2,0,0,1,1,1,0,0,0,0,1,1,1,0,0,0,2,0,1],
  [1,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
];

// Game state enum
const S = { MENU: 0, PLAY: 1, PAUSE: 2, OVER: 3 };

// ================================================================
//  WEAPON DEFINITIONS
//  dmg=damage per bullet, rate=fire delay ms, bspd=bullet speed px/f
//  spread=angle variance rad, ammo=null→infinite, reload=ms
//  count=bullets per shot, xpl=explosive, xrad=explosion radius
// ================================================================
const WDEFS = [
  {
    id: 0, name: 'PISTOL',
    dmg: 30, rate: 380, bspd: 10, spread: 0.02,
    ammo: null, maxAmmo: null, reload: 700,
    count: 1, xpl: false, xrad: 0,
    color: '#ffff44',
  },
  {
    id: 1, name: 'SHOTGUN',
    dmg: 22, rate: 850, bspd: 9, spread: 0.28,
    ammo: 24, maxAmmo: 24, reload: 1400,
    count: 6, xpl: false, xrad: 0,
    color: '#ff8833',
  },
  {
    id: 2, name: 'MACHINE GUN',
    dmg: 13, rate: 85, bspd: 13, spread: 0.07,
    ammo: 120, maxAmmo: 120, reload: 1800,
    count: 1, xpl: false, xrad: 0,
    color: '#33ffff',
  },
  {
    id: 3, name: 'ROCKET',
    dmg: 80, rate: 1400, bspd: 7, spread: 0,
    ammo: 6, maxAmmo: 6, reload: 2200,
    count: 1, xpl: true, xrad: 105,
    color: '#ff4400',
  },
];

// ================================================================
//  ENEMY TEMPLATES
// ================================================================
const ETYPES = {
  NORMAL: {
    hp: 80,   spd: 1.20, sz: 26,
    color: '#2b5225', eye: '#ff3333',
    dmg: 8,   pts: 100,  interval: 500,
  },
  FAST: {
    hp: 35,   spd: 2.70, sz: 20,
    color: '#7a1515', eye: '#ffbb00',
    dmg: 6,   pts: 150,  interval: 280,
  },
  TANK: {
    hp: 320,  spd: 0.65, sz: 34,
    color: '#1a3366', eye: '#00eeff',
    dmg: 20,  pts: 300,  interval: 700,
  },
};

// ================================================================
//  MATH UTILITIES
// ================================================================
const clamp  = (v, mn, mx) => Math.min(mx, Math.max(mn, v));
const dist   = (ax, ay, bx, by) => Math.sqrt((bx-ax)**2 + (by-ay)**2);
const rnd    = (mn, mx) => Math.random() * (mx - mn) + mn;
const rndInt = (mn, mx) => Math.floor(rnd(mn, mx + 1));

// ================================================================
//  TILE / COLLISION UTILITIES
// ================================================================

/** Returns tile ID at tile coords tx,ty (wall if out-of-bounds) */
function tileAt(tx, ty) {
  if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return T_WALL;
  return MAP[ty][tx];
}

/** True if tile is solid (wall or crate) */
const isSolid = (tx, ty) => tileAt(tx, ty) !== T_FLOOR;

/**
 * AABB wall collision check.
 * cx,cy = entity center; hw,hh = half-extents.
 * A small inward margin prevents corner-getting.
 */
function wallHit(cx, cy, hw, hh) {
  const m = 2; // pixel margin
  const l = Math.floor((cx - hw + m) / TILE);
  const r = Math.floor((cx + hw - m) / TILE);
  const t = Math.floor((cy - hh + m) / TILE);
  const b = Math.floor((cy + hh - m) / TILE);
  for (let ty = t; ty <= b; ty++)
    for (let tx = l; tx <= r; tx++)
      if (isSolid(tx, ty)) return true;
  return false;
}

// ================================================================
//  INPUT HANDLER
// ================================================================
const Input = {
  _keys: new Set(),
  mouse: { x: CVS_W / 2, y: CVS_H / 2, down: false },

  bind(canvas) {
    // Keyboard
    window.addEventListener('keydown', e => {
      this._keys.add(e.code);
      const noScroll = ['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
      if (noScroll.includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', e => this._keys.delete(e.code));

    // Mouse position (account for canvas scaling)
    canvas.addEventListener('mousemove', e => {
      const rect = canvas.getBoundingClientRect();
      const sx = canvas.width  / rect.width;
      const sy = canvas.height / rect.height;
      this.mouse.x = (e.clientX - rect.left) * sx;
      this.mouse.y = (e.clientY - rect.top)  * sy;
    });
    canvas.addEventListener('mousedown', e => { if (e.button === 0) this.mouse.down = true; });
    canvas.addEventListener('mouseup',   e => { if (e.button === 0) this.mouse.down = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  },

  key: function(code) { return this._keys.has(code); },
};

// ================================================================
//  SCREEN SHAKE
// ================================================================
const Shake = {
  x: 0, y: 0, mag: 0, dur: 0,
  trigger(mag, dur) {
    if (mag > this.mag) { this.mag = mag; this.dur = dur; }
  },
  update() {
    if (this.dur > 0) {
      this.x = (Math.random() - 0.5) * this.mag * 2;
      this.y = (Math.random() - 0.5) * this.mag * 2;
      this.dur--;
      this.mag *= 0.87;
    } else {
      this.x = 0; this.y = 0; this.mag = 0;
    }
  },
};

// ================================================================
//  PARTICLE
// ================================================================
class Particle {
  /**
   * @param {number} x,y   starting position
   * @param {number} vx,vy initial velocity
   * @param {string} col   CSS color
   * @param {number} r     radius
   * @param {number} life  lifetime in frames
   * @param {number} grav  gravity per frame (optional)
   */
  constructor(x, y, vx, vy, col, r, life, grav = 0) {
    this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.col = col; this.r = r;
    this.life = life; this.maxLife = life;
    this.grav = grav;
  }

  update() {
    this.x  += this.vx;
    this.y  += this.vy;
    this.vy += this.grav;
    this.vx *= 0.93;
    this.vy *= 0.93;
    this.life--;
  }

  draw(ctx) {
    const a = this.life / this.maxLife;
    ctx.globalAlpha = a;
    ctx.fillStyle = this.col;
    ctx.beginPath();
    ctx.arc(this.x, this.y, Math.max(0.1, this.r * a), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  get dead() { return this.life <= 0; }
}

// ── Particle factory helpers ──────────────────────────────────

function bloodBurst(x, y, n = 8) {
  const ps = [];
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2);
    const s = rnd(1.5, 4.5);
    ps.push(new Particle(
      x, y, Math.cos(a) * s, Math.sin(a) * s,
      `hsl(${rndInt(0, 18)}, 100%, ${rndInt(22, 42)}%)`,
      rnd(2, 5), rndInt(16, 34), 0.12,
    ));
  }
  return ps;
}

function muzzleFlash(x, y) {
  const ps = [];
  for (let i = 0; i < 7; i++) {
    const a = rnd(0, Math.PI * 2);
    const s = rnd(2, 7);
    ps.push(new Particle(
      x, y, Math.cos(a) * s, Math.sin(a) * s,
      `hsl(${rndInt(35, 58)}, 100%, 70%)`,
      rnd(1.5, 3.5), rndInt(4, 10),
    ));
  }
  return ps;
}

function explosionBurst(x, y, rad) {
  const ps = [];
  for (let i = 0; i < 28; i++) {
    const a = rnd(0, Math.PI * 2);
    const s = rnd(2, rad / 11);
    ps.push(new Particle(
      x, y, Math.cos(a) * s, Math.sin(a) * s,
      `hsl(${rndInt(0, 48)}, 100%, ${rndInt(50, 82)}%)`,
      rnd(3, 7), rndInt(22, 50), 0.06,
    ));
  }
  return ps;
}

// ================================================================
//  SCORE TEXT (floating "+100" popups)
// ================================================================
class ScoreText {
  constructor(x, y, value, col = '#ffdd00') {
    this.x = x; this.y = y;
    this.text = '+' + value;
    this.col = col;
    this.life = 58; this.maxLife = 58;
  }
  update() { this.y -= 0.55; this.life--; }
  draw(ctx) {
    ctx.globalAlpha = this.life / this.maxLife;
    ctx.fillStyle = this.col;
    ctx.font = 'bold 13px "Share Tech Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(this.text, this.x, this.y);
    ctx.globalAlpha = 1;
  }
  get dead() { return this.life <= 0; }
}

// ================================================================
//  EXPLOSION (visual ring + radial damage trigger)
// ================================================================
class Explosion {
  constructor(x, y, rad) {
    this.x = x; this.y = y; this.rad = rad;
    this.life = 30; this.maxLife = 30;
  }

  update() { this.life--; }

  draw(ctx) {
    const t  = 1 - this.life / this.maxLife;       // 0→1 as it expands
    const r  = this.rad * Math.sqrt(t);            // expanding radius
    const a  = this.life / this.maxLife;           // alpha fades out

    // Radial fire gradient
    const g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, r);
    g.addColorStop(0,   `rgba(255,220,80,${a})`);
    g.addColorStop(0.4, `rgba(255,100,0,${a * 0.8})`);
    g.addColorStop(1,   `rgba(200,20,0,0)`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Outer ring
    ctx.globalAlpha = a * 0.55;
    ctx.strokeStyle = '#ff6600';
    ctx.lineWidth   = 3;
    ctx.beginPath();
    ctx.arc(this.x, this.y, r * 1.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  get dead() { return this.life <= 0; }
}

// ================================================================
//  BULLET
// ================================================================
class Bullet {
  /**
   * @param {number} x,y     spawn position
   * @param {number} angle   radians
   * @param {object} wdef    weapon definition
   */
  constructor(x, y, angle, wdef) {
    this.x = x; this.y = y;
    this.vx = Math.cos(angle) * wdef.bspd;
    this.vy = Math.sin(angle) * wdef.bspd;
    this.dmg  = wdef.dmg;
    this.xpl  = wdef.xpl;
    this.xrad = wdef.xrad;
    this.r    = wdef.xpl ? 6 : 3;
    this.col  = wdef.color;
    this.trail = [];
    this.dead  = false;
  }

  update() {
    // Store trail point
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 6) this.trail.shift();

    this.x += this.vx;
    this.y += this.vy;

    // Kill on wall hit or out of bounds
    const tx = Math.floor(this.x / TILE);
    const ty = Math.floor(this.y / TILE);
    if (isSolid(tx, ty) || this.x < 0 || this.x > CVS_W || this.y < 0 || this.y > CVS_H) {
      this.dead = true;
    }
  }

  draw(ctx) {
    // Trail (faded)
    for (let i = 0; i < this.trail.length; i++) {
      const a = (i / this.trail.length) * 0.3;
      ctx.globalAlpha = a;
      ctx.fillStyle = this.col;
      ctx.beginPath();
      ctx.arc(this.trail[i].x, this.trail[i].y, this.r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Bullet core with glow
    ctx.shadowColor = this.col;
    ctx.shadowBlur  = 10;
    ctx.fillStyle   = this.col;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

// ================================================================
//  POWER-UP (floor pickup)
// ================================================================
class PowerUp {
  /**
   * @param {number} x,y
   * @param {'health'|'speed'|'ammo'} type
   */
  constructor(x, y, type) {
    this.x = x; this.y = y; this.type = type;
    this.r    = 12;
    this.dead = false;
    this.t    = 0;
    this.life = 600; // despawn after 10s
  }

  update() { this.t += 0.08; this.life--; if (this.life <= 0) this.dead = true; }

  draw(ctx) {
    if (this.dead) return;
    const scale = 1 + Math.sin(this.t) * 0.12;
    const alpha = this.life < 120 ? this.life / 120 : 1;
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(scale, scale);

    const col = this.type === 'health' ? '#ff2244'
              : this.type === 'speed'  ? '#00ddff'
              : '#ffdd00';
    ctx.shadowColor = col;
    ctx.shadowBlur  = 14;
    ctx.fillStyle   = col;

    if (this.type === 'health') {
      // Plus / cross
      ctx.fillRect(-3, -10, 6, 20);
      ctx.fillRect(-10, -3, 20, 6);
    } else if (this.type === 'speed') {
      // Lightning bolt
      ctx.beginPath();
      ctx.moveTo(4, -11); ctx.lineTo(-3, -1); ctx.lineTo(2, -1);
      ctx.lineTo(-4, 11); ctx.lineTo(3, 1); ctx.lineTo(-2, 1);
      ctx.closePath(); ctx.fill();
    } else {
      // Ammo crate
      ctx.fillRect(-9, -7, 18, 14);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-6, -4, 12, 8);
    }
    ctx.shadowBlur = 0;
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

// ================================================================
//  PLAYER
// ================================================================
class Player {
  constructor() {
    // Position (center)
    this.x = CVS_W / 2;
    this.y = CVS_H / 2;
    this.hw = 14; this.hh = 14;  // half-extents for collision

    // Stats
    this.hp    = 100;
    this.maxHp = 100;
    this.lives = 3;
    this.score = 0;
    this.kills = 0;
    this.angle = 0;

    // Movement
    this.baseSpeed = 3.2;
    this.speed     = 3.2;

    // Weapons — clone wdef objects and add runtime ammo state
    this.weapons = WDEFS.map(w => ({ ...w, cur: w.ammo === null ? Infinity : w.ammo }));
    this.wi        = 0;         // active weapon index
    this.lastShot  = 0;         // timestamp of last shot
    this.reloading = false;
    this.reloadEnd = 0;

    // Status timers
    this.invTimer       = 0;    // invincibility frames (after respawn)
    this.flashTimer     = 0;    // red-flash frames (on hit)
    this.speedBoost     = 0;    // remaining speed-boost frames
  }

  /** Currently equipped weapon object */
  get wep() { return this.weapons[this.wi]; }

  // ── Combat ────────────────────────────────────────────────────

  /** Returns true only when all lives are gone */
  hurt(amount) {
    if (this.invTimer > 0) return false;
    this.hp -= amount;
    this.flashTimer = 20;
    if (this.hp <= 0) {
      this.hp = 0;
      this.lives--;
      if (this.lives > 0) { this.respawn(); return false; }
      return true; // permanently dead
    }
    return false;
  }

  respawn() {
    this.x = CVS_W / 2;
    this.y = CVS_H / 2;
    this.hp = this.maxHp;
    this.invTimer = 210; // 3.5 s of invincibility
  }

  // ── Weapons ────────────────────────────────────────────────────

  reload() {
    const w = this.wep;
    if (this.reloading || w.cur === Infinity || w.cur === w.maxAmmo) return;
    this.reloading = true;
    this.reloadEnd = Date.now() + w.reload;
  }

  /** Returns array of Bullet instances, or null if can't shoot */
  tryShoot() {
    const w = this.wep;
    if (this.reloading) return null;
    if (w.cur <= 0)     { this.reload(); return null; }
    if (Date.now() - this.lastShot < w.rate) return null;

    this.lastShot = Date.now();
    if (w.cur !== Infinity) {
      w.cur--;
      if (w.cur === 0) setTimeout(() => this.reload(), 40);
    }

    const cx = this.x + Math.cos(this.angle) * 22;
    const cy = this.y + Math.sin(this.angle) * 22;
    const bullets = [];
    for (let i = 0; i < w.count; i++) {
      const spread = (Math.random() - 0.5) * w.spread * 2;
      bullets.push(new Bullet(cx, cy, this.angle + spread, w));
    }
    return bullets;
  }

  // ── Update ─────────────────────────────────────────────────────

  update() {
    // Timers
    if (this.invTimer   > 0) this.invTimer--;
    if (this.flashTimer > 0) this.flashTimer--;
    if (this.speedBoost > 0) { this.speedBoost--; this.speed = this.baseSpeed * 1.85; }
    else                       this.speed = this.baseSpeed;

    // Reload completion
    if (this.reloading && Date.now() >= this.reloadEnd) {
      this.wep.cur   = this.wep.maxAmmo;
      this.reloading = false;
    }

    // Movement input
    let dx = 0, dy = 0;
    if (Input.key('KeyW') || Input.key('ArrowUp'))    dy -= 1;
    if (Input.key('KeyS') || Input.key('ArrowDown'))  dy += 1;
    if (Input.key('KeyA') || Input.key('ArrowLeft'))  dx -= 1;
    if (Input.key('KeyD') || Input.key('ArrowRight')) dx += 1;
    if (dx && dy) { dx *= 0.707; dy *= 0.707; } // normalise diagonal

    // Move — x and y axes checked independently (allows wall-sliding)
    const nx = this.x + dx * this.speed;
    if (!wallHit(nx, this.y, this.hw, this.hh))
      this.x = clamp(nx, this.hw, CVS_W - this.hw);

    const ny = this.y + dy * this.speed;
    if (!wallHit(this.x, ny, this.hw, this.hh))
      this.y = clamp(ny, this.hh, CVS_H - this.hh);

    // Aim at mouse
    this.angle = Math.atan2(Input.mouse.y - this.y, Input.mouse.x - this.x);

    // Weapon switch
    if (Input.key('Digit1')) this._setWep(0);
    if (Input.key('Digit2')) this._setWep(1);
    if (Input.key('Digit3')) this._setWep(2);
    if (Input.key('Digit4')) this._setWep(3);
    if (Input.key('KeyR'))   this.reload();
  }

  _setWep(i) {
    if (i !== this.wi) { this.wi = i; this.reloading = false; }
  }

  // ── Draw ───────────────────────────────────────────────────────

  draw(ctx) {
    // Blink during invincibility
    if (this.invTimer > 0 && Math.floor(this.invTimer / 6) % 2 === 0) return;

    const flashing = this.flashTimer > 0 && Math.floor(this.flashTimer / 3) % 2 === 0;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.shadowColor = flashing ? '#ff0000' : '#44ff88';
    ctx.shadowBlur  = 18;

    // ── Legs (static blocks behind body)
    ctx.fillStyle = flashing ? '#dd3333' : '#1a5538';
    ctx.fillRect(-6, 10, 5, 8);
    ctx.fillRect(1,  10, 5, 8);

    // ── Body
    ctx.fillStyle = flashing ? '#ff5555' : '#2d7a50';
    ctx.fillRect(-this.hw, -this.hh, this.hw * 2, this.hh * 2);

    // ── Head (offset forward in facing direction)
    ctx.fillStyle = flashing ? '#ff7777' : '#3d9a60';
    ctx.fillRect(-9, -13, 18, 16);

    // ── Eyes (white + pupil)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-7, -10, 5, 5);
    ctx.fillRect(2,  -10, 5, 5);
    ctx.fillStyle = '#000000';
    ctx.fillRect(-6, -9, 3, 3);
    ctx.fillRect(3,  -9, 3, 3);

    // ── Gun barrel
    ctx.fillStyle = '#777777';
    ctx.fillRect(2, -3, 20, 5);
    ctx.fillStyle = '#444444';
    ctx.fillRect(18, -4, 6, 7);

    ctx.shadowBlur = 0;
    ctx.restore();
  }
}

// ================================================================
//  ENEMY
// ================================================================
class Enemy {
  /**
   * @param {number} x,y
   * @param {'NORMAL'|'FAST'|'TANK'} type
   */
  constructor(x, y, type) {
    this.x    = x;
    this.y    = y;
    this.type = type;

    const t      = ETYPES[type];
    this.hp      = t.hp;   this.maxHp = t.hp;
    this.spd     = t.spd;  this.sz    = t.sz;
    this.hw      = t.sz / 2; this.hh  = t.sz / 2;
    this.col     = t.color;  this.eye = t.eye;
    this.dmg     = t.dmg;  this.pts   = t.pts;
    this.interval = t.interval;

    this.angle    = 0;
    this.lastDmg  = 0;
    this.flash    = 0;
    this.dead     = false;
    this.dying    = false;
    this.dyingT   = 24;    // death animation frames
    this.bob      = rnd(0, Math.PI * 2);
    this.bobRate  = rnd(0.05, 0.13);
  }

  // ── Combat ────────────────────────────────────────────────────

  hurt(amount) {
    this.hp   -= amount;
    this.flash  = 9;
    if (this.hp <= 0 && !this.dying) {
      this.hp    = 0;
      this.dying = true;
    }
  }

  // ── Update ─────────────────────────────────────────────────────

  /**
   * @param {number} px,py  player position
   * @returns {number}      damage dealt to player this frame (0 or dmg)
   */
  update(px, py) {
    if (this.dying) {
      this.dyingT--;
      if (this.dyingT <= 0) this.dead = true;
      return 0;
    }

    if (this.flash > 0) this.flash--;
    this.bob += this.bobRate;

    // ── Pathfinding: direct pursuit with wall-slide fallback ───
    const dx = px - this.x;
    const dy = py - this.y;
    const d  = Math.sqrt(dx * dx + dy * dy);

    if (d > 1) {
      this.angle = Math.atan2(dy, dx);
      const nx = dx / d;
      const ny = dy / d;

      const mx = this.x + nx * this.spd;
      const my = this.y + ny * this.spd;

      if (!wallHit(mx, my, this.hw, this.hh)) {
        this.x = mx; this.y = my;
      } else if (!wallHit(mx, this.y, this.hw, this.hh)) {
        this.x = mx;                            // slide along y
      } else if (!wallHit(this.x, my, this.hw, this.hh)) {
        this.y = my;                            // slide along x
      } else {
        // Perpendicular jitter to escape tight corners
        const pmx = this.x + (-ny) * this.spd;
        const pmy = this.y + ( nx) * this.spd;
        if (!wallHit(pmx, pmy, this.hw, this.hh)) {
          this.x = pmx; this.y = pmy;
        }
      }
    }

    // ── Contact damage ─────────────────────────────────────────
    if (d < this.hw + 14 + 4) {
      const now = Date.now();
      if (now - this.lastDmg >= this.interval) {
        this.lastDmg = now;
        return this.dmg;
      }
    }
    return 0;
  }

  // ── Draw ───────────────────────────────────────────────────────

  draw(ctx) {
    if (this.dead) return;

    const a  = this.dying ? this.dyingT / 24 : 1;
    const fl = this.flash > 0 && Math.floor(this.flash / 2) % 2 === 0;
    ctx.globalAlpha = a;

    const bobY = Math.sin(this.bob) * 2;

    ctx.save();
    ctx.translate(this.x, this.y + bobY);
    ctx.rotate(this.angle);

    ctx.shadowColor = fl ? '#ffffff' : this.eye;
    ctx.shadowBlur  = fl ? 28 : 10;

    // Body
    ctx.fillStyle = fl ? '#ffffff' : this.col;
    ctx.fillRect(-this.hw, -this.hh, this.sz, this.sz);

    // Tank armour accents
    if (this.type === 'TANK') {
      ctx.fillStyle = 'rgba(0,200,255,0.35)';
      ctx.fillRect(-this.hw, -this.hh, this.sz, 4);
      ctx.fillRect(-this.hw, this.hh - 4, this.sz, 4);
    }

    // Eyes
    ctx.fillStyle = this.eye;
    ctx.fillRect(-6, -8, 5, 5);
    ctx.fillRect( 2, -8, 5, 5);

    ctx.shadowBlur = 0;
    ctx.restore();

    // HP bar (world-space, above head)
    const bw = this.sz + 6;
    const bx = this.x - bw / 2;
    const by = this.y - this.hh - 13 + bobY;
    const hp01 = this.hp / this.maxHp;

    ctx.fillStyle = '#1a0000';
    ctx.fillRect(bx, by, bw, 5);
    ctx.fillStyle = hp01 > 0.5 ? '#00ff44' : hp01 > 0.25 ? '#ffaa00' : '#ff2200';
    ctx.fillRect(bx, by, bw * hp01, 5);

    // Type badge for Tank
    if (this.type === 'TANK') {
      ctx.fillStyle = '#00eeff';
      ctx.font      = '7px "Share Tech Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TANK', this.x, by - 4);
    }

    ctx.globalAlpha = 1;
  }
}

// ================================================================
//  WAVE MANAGER
// ================================================================
class WaveManager {
  constructor() {
    this.wave  = 0;
    this.queue = [];
    this.timer = 0;
    this.spawnInterval = 60; // frames between spawns
  }

  reset() { this.wave = 0; this.queue = []; this.timer = 0; }

  /** Advance to next wave; returns wave number */
  nextWave() {
    this.wave++;
    this.queue = this._build(this.wave);
    this.timer = 0;
    return this.wave;
  }

  /** Build spawn queue for given wave */
  _build(w) {
    const normals = Math.min(4 + w * 2, 18);
    const fasts   = w >= 3 ? Math.min((w - 2) * 2, 12) : 0;
    const tanks   = w >= 5 ? Math.min(Math.floor((w - 4) * 0.7), 6) : 0;

    const q = [
      ...Array(normals).fill('NORMAL'),
      ...Array(fasts).fill('FAST'),
      ...Array(tanks).fill('TANK'),
    ];
    // Fisher-Yates shuffle
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [q[i], q[j]] = [q[j], q[i]];
    }
    return q;
  }

  /** Call each frame; returns new Enemy or null */
  update() {
    if (!this.queue.length) return null;
    if (++this.timer < this.spawnInterval) return null;
    this.timer = 0;
    return new Enemy(...this._spawnPos(), this.queue.shift());
  }

  /** Pick a random edge tile for spawning */
  _spawnPos() {
    const pts = [];
    for (let tx = 1; tx < COLS - 1; tx++) {
      if (MAP[1][tx]        === T_FLOOR) pts.push([tx * TILE + TILE / 2, TILE + TILE / 2]);
      if (MAP[ROWS-2][tx]   === T_FLOOR) pts.push([tx * TILE + TILE / 2, (ROWS-2) * TILE + TILE / 2]);
    }
    for (let ty = 2; ty < ROWS - 2; ty++) {
      if (MAP[ty][1]        === T_FLOOR) pts.push([TILE + TILE / 2, ty * TILE + TILE / 2]);
      if (MAP[ty][COLS-2]   === T_FLOOR) pts.push([(COLS-2) * TILE + TILE / 2, ty * TILE + TILE / 2]);
    }
    return pts[rndInt(0, pts.length - 1)];
  }

  get done() { return this.queue.length === 0; }
}

// ================================================================
//  MAP RENDERER
// ================================================================
function drawMap(ctx) {
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const tile = MAP[ty][tx];
      const x = tx * TILE;
      const y = ty * TILE;

      if (tile === T_FLOOR) {
        ctx.fillStyle = '#111111';
        ctx.fillRect(x, y, TILE, TILE);
        // Subtle grid lines
        ctx.strokeStyle = '#191919';
        ctx.lineWidth   = 0.5;
        ctx.strokeRect(x, y, TILE, TILE);

      } else if (tile === T_WALL) {
        // Base stone colour
        ctx.fillStyle = '#2c1c0c';
        ctx.fillRect(x, y, TILE, TILE);
        // Top-left bevel (lighter)
        ctx.fillStyle = '#4a3020';
        ctx.fillRect(x, y, TILE, 5);
        ctx.fillRect(x, y, 5, TILE);
        // Bottom-right shadow (darker)
        ctx.fillStyle = '#100800';
        ctx.fillRect(x + TILE - 5, y, 5, TILE);
        ctx.fillRect(x, y + TILE - 5, TILE, 5);
        // Centre panel indent
        ctx.fillStyle = '#382516';
        ctx.fillRect(x + 6, y + 6, TILE - 12, TILE - 12);
        // Mortar cross lines
        ctx.strokeStyle = '#1a0e05';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 6, y + 6, TILE - 12, TILE - 12);

      } else if (tile === T_CRATE) {
        ctx.fillStyle = '#111111';
        ctx.fillRect(x, y, TILE, TILE);
        // Crate body
        ctx.fillStyle = '#5a3a16';
        ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
        // Planks
        ctx.strokeStyle = '#7a5a28';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);
        ctx.strokeRect(x + 8, y + 3, TILE - 16, TILE - 6);
        // Diagonal X cross
        ctx.beginPath();
        ctx.moveTo(x + 3, y + 3);       ctx.lineTo(x + TILE - 3, y + TILE - 3);
        ctx.moveTo(x + TILE - 3, y + 3); ctx.lineTo(x + 3, y + TILE - 3);
        ctx.stroke();
      }
    }
  }
}

// ================================================================
//  HUD UPDATER (DOM bridge)
// ================================================================
function updateHUD(player, waveMgr, waveActive, transTimer) {
  // Health bar
  const hp01 = player.hp / player.maxHp;
  const fill  = document.getElementById('healthFill');
  fill.style.width      = (hp01 * 100) + '%';
  fill.style.background = hp01 > 0.5 ? '#00ee44' : hp01 > 0.25 ? '#ffaa00' : '#ff2200';
  document.getElementById('healthNum').textContent = Math.ceil(player.hp);

  // Lives (heart symbols)
  document.getElementById('livesNum').textContent = '❤ '.repeat(player.lives).trim() || '☠';

  // Wave & score
  document.getElementById('waveNum').textContent  = waveMgr.wave;
  document.getElementById('scoreNum').textContent = player.score;

  // Weapon info
  const w = player.wep;
  document.getElementById('weaponName').textContent = w.name;
  document.getElementById('ammoDisplay').textContent =
    player.reloading
      ? `RELOADING ${Math.floor((1 - (player.reloadEnd - Date.now()) / w.reload) * 100)}%`
      : w.cur === Infinity ? '∞' : `${w.cur} / ${w.maxAmmo}`;

  // Wave status line
  const wStat = document.getElementById('waveStatus');
  wStat.textContent = (!waveActive && transTimer > 0)
    ? `NEXT WAVE IN ${Math.ceil(transTimer / 60)}s` : '';

  // Weapon slot highlights + ammo
  for (let i = 0; i < 4; i++) {
    const slot = document.getElementById('ws' + i);
    if (!slot) continue;
    slot.classList.toggle('active', i === player.wi);
    const pw = player.weapons[i];
    slot.querySelector('.wammo').textContent = pw.cur === Infinity ? '∞' : pw.cur;
  }
}

// ================================================================
//  WAVE ANNOUNCE (CSS-driven animation)
// ================================================================
function announce(text) {
  const el = document.getElementById('waveAnnounce');
  const tx = document.getElementById('waveAnnounceText');
  tx.textContent = text;
  el.style.transition = 'none';
  el.style.opacity    = '1';
  el.style.transform  = 'translate(-50%, -50%) scale(1)';
  clearTimeout(el._timer);
  el._timer = setTimeout(() => {
    el.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
    el.style.opacity    = '0';
    el.style.transform  = 'translate(-50%, -50%) scale(0.85)';
  }, 2100);
}

// ================================================================
//  MAIN GAME CLASS
// ================================================================
class Game {
  constructor() {
    /** @type {HTMLCanvasElement} */
    this.canvas = document.getElementById('gameCanvas');
    /** @type {CanvasRenderingContext2D} */
    this.ctx    = this.canvas.getContext('2d');
    this.canvas.width  = CVS_W;
    this.canvas.height = CVS_H;

    this.state     = S.MENU;
    this.player    = null;
    this.waveMgr   = null;

    // Entity lists
    this.enemies    = [];
    this.bullets    = [];
    this.particles  = [];
    this.scoreTexts = [];
    this.explosions = [];
    this.powerUps   = [];

    // Wave state
    this.waveActive = false;
    this.transTimer = 0;
    this.transDur   = 180; // frames between waves (~3s at 60fps)

    this._raf = null;

    // Bind & init
    Input.bind(this.canvas);
    this._bindUI();
    this._loadHi();
    this._loop = this._loop.bind(this);
  }

  // ── UI bindings ────────────────────────────────────────────────

  _bindUI() {
    document.getElementById('startBtn').onclick   = () => this.start();
    document.getElementById('resumeBtn').onclick  = () => this.resume();
    document.getElementById('restartBtn').onclick = () => this.start();

    window.addEventListener('keydown', e => {
      if (e.code !== 'Escape') return;
      if (this.state === S.PLAY)  this.pause();
      else if (this.state === S.PAUSE) this.resume();
    });
  }

  _loadHi() {
    document.getElementById('highScoreNum').textContent =
      localStorage.getItem('bxhd_hi') || '0';
  }

  // ── State transitions ──────────────────────────────────────────

  start() {
    // Fresh game state
    this.player    = new Player();
    this.waveMgr   = new WaveManager();
    this.enemies   = [];
    this.bullets   = [];
    this.particles = [];
    this.scoreTexts = [];
    this.explosions = [];
    this.powerUps  = [];
    this.waveActive = false;
    this.transTimer = this.transDur;

    this.state = S.PLAY;

    // DOM
    document.getElementById('startScreen').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
    document.getElementById('pauseScreen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('newHighScore').classList.add('hidden');

    announce('GET READY!');

    // Start (or restart) RAF loop
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(this._loop);
  }

  pause() {
    this.state = S.PAUSE;
    document.getElementById('pauseScreen').classList.remove('hidden');
  }

  resume() {
    this.state = S.PLAY;
    document.getElementById('pauseScreen').classList.add('hidden');
  }

  _gameOver() {
    this.state = S.OVER;
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.remove('hidden');
    document.getElementById('finalScore').textContent = this.player.score;
    document.getElementById('finalWave').textContent  = this.waveMgr.wave;
    document.getElementById('finalKills').textContent = this.player.kills;

    const hi = parseInt(localStorage.getItem('bxhd_hi') || '0');
    if (this.player.score > hi) {
      localStorage.setItem('bxhd_hi', this.player.score);
      document.getElementById('newHighScore').classList.remove('hidden');
      document.getElementById('highScoreNum').textContent = this.player.score;
    }
  }

  // ── Explosion logic ────────────────────────────────────────────

  /**
   * Spawn explosion effect and apply radial damage.
   * Damages enemies and deals splash damage to player.
   */
  _explode(x, y, rad, dmg) {
    this.explosions.push(new Explosion(x, y, rad));
    this.particles.push(...explosionBurst(x, y, rad));
    Shake.trigger(12, 24);

    // Damage enemies in radius
    for (const e of this.enemies) {
      if (e.dead || e.dying) continue;
      const d = dist(e.x, e.y, x, y);
      if (d < rad) {
        const falloff  = 1 - d / rad;
        const prevDead = e.hp <= 0;
        e.hurt(dmg * falloff);
        if (e.hp <= 0 && e.dying && !prevDead) {
          this._onEnemyKilled(e);
        }
      }
    }

    // Splash damage to player (50% of direct damage)
    const pd = dist(this.player.x, this.player.y, x, y);
    if (pd < rad) {
      const falloff = 1 - pd / rad;
      if (this.player.hurt(dmg * 0.5 * falloff)) {
        this._gameOver();
      }
    }
  }

  /** Called when an enemy's HP hits zero for the first time */
  _onEnemyKilled(enemy) {
    this.player.score += enemy.pts;
    this.player.kills++;
    this.scoreTexts.push(new ScoreText(enemy.x, enemy.y - 22, enemy.pts));
    this.particles.push(...bloodBurst(enemy.x, enemy.y, 10));
    this._maybeDropPowerUp(enemy.x, enemy.y);
  }

  /** 12% chance to drop a power-up at given world position */
  _maybeDropPowerUp(x, y) {
    if (Math.random() > 0.12) return;
    const types = ['health', 'speed', 'ammo'];
    this.powerUps.push(new PowerUp(x, y, types[rndInt(0, 2)]));
  }

  // ── Power-up collection ────────────────────────────────────────

  _checkPowerUps() {
    for (const pu of this.powerUps) {
      if (pu.dead) continue;
      if (dist(pu.x, pu.y, this.player.x, this.player.y) > this.player.hw + pu.r + 4) continue;
      pu.dead = true;

      if (pu.type === 'health') {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 50);
        this.scoreTexts.push(new ScoreText(pu.x, pu.y, 'HEAL!', '#ff2244'));

      } else if (pu.type === 'speed') {
        this.player.speedBoost = 300;
        this.scoreTexts.push(new ScoreText(pu.x, pu.y, 'SPEED!', '#00ddff'));

      } else { // ammo
        const w = this.player.wep;
        if (w.maxAmmo !== null) {
          w.cur = w.maxAmmo;
          this.scoreTexts.push(new ScoreText(pu.x, pu.y, 'AMMO!', '#ffdd00'));
        }
      }
    }
  }

  // ── Main update ────────────────────────────────────────────────

  update() {
    if (this.state !== S.PLAY) return;

    Shake.update();

    // Wave transition countdown
    if (!this.waveActive) {
      if (this.transTimer > 0) this.transTimer--;
      else                     this._beginWave();
    }

    // Wave completion check
    if (this.waveActive && this.waveMgr.done && this.enemies.every(e => e.dead)) {
      this.waveActive = false;
      this.transTimer = this.transDur;
      announce(`WAVE ${this.waveMgr.wave} CLEAR!`);
    }

    // Spawn next queued enemy
    if (this.waveActive) {
      const ne = this.waveMgr.update();
      if (ne) this.enemies.push(ne);
    }

    // ── Player ──
    this.player.update();

    // Shooting
    if (Input.mouse.down) {
      const bs = this.player.tryShoot();
      if (bs && bs.length) {
        this.bullets.push(...bs);
        const tip = bs[0];
        this.particles.push(...muzzleFlash(tip.x, tip.y));
      }
    }

    // ── Enemies ──
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dmg = e.update(this.player.x, this.player.y);
      if (dmg > 0) {
        if (this.player.hurt(dmg)) { this._gameOver(); return; }
        this.particles.push(...bloodBurst(this.player.x, this.player.y, 4));
      }
    }

    // ── Bullets ──
    for (const b of this.bullets) {
      b.update();
      if (b.dead) {
        // Explosive bullets explode on wall-hit too
        if (b.xpl) this._explode(b.x, b.y, b.xrad, b.dmg);
        continue;
      }
      // Bullet–enemy collision
      for (const e of this.enemies) {
        if (e.dead || e.dying) continue;
        if (dist(b.x, b.y, e.x, e.y) > e.hw + b.r) continue;

        b.dead = true;
        if (b.xpl) {
          this._explode(b.x, b.y, b.xrad, b.dmg);
        } else {
          const wasAlive = e.hp > 0;
          e.hurt(b.dmg);
          this.particles.push(...bloodBurst(b.x, b.y, 5));
          if (e.hp <= 0 && e.dying && wasAlive) this._onEnemyKilled(e);
        }
        break;
      }
    }

    // ── Power-ups ──
    for (const pu of this.powerUps) pu.update();
    this._checkPowerUps();

    // ── Effects ──
    for (const p  of this.particles)  p.update();
    for (const st of this.scoreTexts) st.update();
    for (const ex of this.explosions) ex.update();

    // ── Cleanup dead objects ──
    this.bullets    = this.bullets.filter(b  => !b.dead);
    this.enemies    = this.enemies.filter(e  => !e.dead);
    this.particles  = this.particles.filter(p => !p.dead);
    this.scoreTexts = this.scoreTexts.filter(s => !s.dead);
    this.explosions = this.explosions.filter(e => !e.dead);
    this.powerUps   = this.powerUps.filter(p  => !p.dead);

    // ── DOM HUD ──
    updateHUD(this.player, this.waveMgr, this.waveActive, this.transTimer);
  }

  _beginWave() {
    this.waveMgr.nextWave();
    this.waveActive = true;
    announce(`WAVE ${this.waveMgr.wave}`);
    document.getElementById('waveNum').textContent = this.waveMgr.wave;
  }

  // ── Main draw ──────────────────────────────────────────────────

  draw() {
    const ctx = this.ctx;

    ctx.save();
    ctx.translate(Shake.x, Shake.y);

    // Clear
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(-20, -20, CVS_W + 40, CVS_H + 40);

    // Tile map
    drawMap(ctx);

    // Power-ups (on floor, behind entities)
    for (const pu of this.powerUps) pu.draw(ctx);

    // Explosion visuals
    for (const ex of this.explosions) ex.draw(ctx);

    // Blood / muzzle particles
    for (const p of this.particles) p.draw(ctx);

    // Enemies
    for (const e of this.enemies) e.draw(ctx);

    // Player
    if (this.player) this.player.draw(ctx);

    // Bullets (on top of everything)
    for (const b of this.bullets) b.draw(ctx);

    // Floating score texts
    for (const st of this.scoreTexts) st.draw(ctx);

    ctx.restore();

    // Wave transition darkening vignette
    if (!this.waveActive && this.transTimer > 30) {
      const frac = Math.min(1, (this.transTimer - 30) / (this.transDur - 30));
      ctx.fillStyle = `rgba(0,0,0,${frac * 0.22})`;
      ctx.fillRect(0, 0, CVS_W, CVS_H);
    }
  }

  // ── RAF loop ───────────────────────────────────────────────────

  _loop() {
    this.update();
    this.draw();
    this._raf = requestAnimationFrame(this._loop);
  }
}

// ================================================================
//  BOOT
// ================================================================
window.addEventListener('load', () => {
  /* Prevent arrow keys from scrolling the page while playing */
  window.addEventListener('keydown', e => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) {
      e.preventDefault();
    }
  }, { passive: false });

  new Game();
});
