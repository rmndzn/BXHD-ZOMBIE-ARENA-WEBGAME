# 🧟 BOXHEAD: ZOMBIE ARENA

> A 1:1 browser clone of the classic Boxhead (Y8 version) — built with pure HTML, CSS & Vanilla JavaScript. No frameworks. No dependencies. Just open and play.

![Game Preview](https://img.shields.io/badge/Status-Playable-brightgreen?style=flat-square)
![HTML5](https://img.shields.io/badge/HTML5-Canvas-orange?style=flat-square&logo=html5)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-yellow?style=flat-square&logo=javascript)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

---

## 📖 Overview

**Boxhead: Zombie Arena** is a top-down 2D zombie shooter inspired by the classic Flash game. Survive endless waves of increasingly dangerous zombies, unlock powerful weapons, collect power-ups, and push for the highest score. Everything runs directly in the browser — no installs, no servers, no build steps.

---

## 🚀 Quick Start

```
1. Download all 3 files into the same folder:
   - index.html
   - style.css
   - script.js

2. Open index.html in any modern browser.

3. Survive.
```

> ✅ Works in Chrome, Firefox, Edge, Safari — any browser with HTML5 Canvas support.

---

## 🎮 Controls

| Input | Action |
|-------|--------|
| `W A S D` | Move |
| `Mouse` | Aim |
| `Left Click` | Shoot |
| `1` | Pistol |
| `2` | Shotgun |
| `3` | Machine Gun |
| `4` | Rocket Launcher |
| `R` | Reload |
| `ESC` | Pause / Resume |

---

## 🔫 Weapons

| # | Weapon | Ammo | Fire Rate | Special |
|---|--------|------|-----------|---------|
| 1 | **Pistol** | ∞ | Medium | Reliable fallback |
| 2 | **Shotgun** | 24 | Slow | 6-pellet spread burst |
| 3 | **Machine Gun** | 120 | Very Fast | High DPS, high spread |
| 4 | **Rocket Launcher** | 6 | Very Slow | 100px explosion radius + screen shake |

All weapons feature:
- Distinct fire rates and reload times
- Automatic reload on empty magazine
- Manual reload with `R`
- Bullet trail glow effects

---

## 🧟 Enemy Types

| Type | HP | Speed | Damage | First Appears |
|------|----|-------|--------|---------------|
| **Normal** | 80 | Slow | 8/hit | Wave 1 |
| **Fast** | 35 | Very Fast | 6/hit | Wave 3 |
| **Tank** | 320 | Very Slow | 20/hit | Wave 5 |

- All enemies path toward the player using wall-sliding movement
- Enemies flash white when hit
- HP bar displayed above each enemy
- Death fade-out animation

---

## 🎁 Power-Ups

Drop randomly on enemy kills (12% chance):

| Icon | Type | Effect |
|------|------|--------|
| ❤ | **Health** | Restore 50 HP |
| ⚡ | **Speed** | 1.85× movement speed for 5 seconds |
| 📦 | **Ammo** | Full refill for current weapon |

Power-ups pulse and despawn after 10 seconds if not collected.

---

## 💥 Visual Effects

- **Muzzle flash** — spark particles on every shot
- **Blood splatter** — particle burst on enemy hit
- **Bullet trails** — glowing trail follows each projectile
- **Explosions** — radial fire gradient + shockwave ring (rockets)
- **Screen shake** — triggered by rocket explosions
- **Score popups** — floating `+100` text on kills
- **Wave announcements** — full-screen wave number reveals

---

## 🗺️ Map

- Fixed 22×15 tile arena (880×600px)
- **Brick walls** — fully solid, decorative bevel shading
- **Wooden crates** — solid obstacles, crosshatch detail
- **Open floor** — subtle grid lines
- Player and enemies slide smoothly along walls (no corner-snagging)

---

## 📊 HUD

```
┌─────────────────────────────────────────────────────┐
│  HEALTH ████████░░  100   WAVE 3        SCORE 2400  │
│  LIVES ❤ ❤ ❤        Wave Clear!        SHOTGUN      │
│                                         18 / 24     │
├─────────────────────────────────────────────────────┤
│  [1 PISTOL ∞] [2 SHOTGUN 18] [3 M.GUN 120] [4 ROCKET 6] │
└─────────────────────────────────────────────────────┘
```

- Health bar changes colour: green → orange → red
- Lives displayed as hearts (☠ on final life lost)
- Active weapon slot highlighted in neon green
- Reload percentage shown while reloading
- High score persisted via `localStorage`

---

## 🧠 Architecture

All game logic lives in `script.js`, structured into clean OOP classes:

```
script.js
├── Constants & Map Data     — tile grid, weapon defs, enemy templates
├── Math Utilities           — clamp, dist, rnd helpers
├── Collision System         — AABB tile-based wall detection
├── Input Handler            — keyboard + mouse state manager
├── Screen Shake             — magnitude + decay system
├── Particle                 — generic particle with gravity
├── Particle Factories       — bloodBurst, muzzleFlash, explosionBurst
├── ScoreText                — floating kill score popups
├── Explosion                — radial visual + damage applicator
├── Bullet                   — projectile with trail rendering
├── PowerUp                  — collectible floor item
├── Player                   — movement, weapons, health, lives
├── Enemy                    — AI pathfinding, 3 types, HP bar
├── WaveManager              — wave building, shuffle, edge spawning
├── Map Renderer             — tile drawing (floor/wall/crate)
├── HUD Updater              — DOM bridge for all UI elements
├── Wave Announce            — CSS-driven full-screen text reveal
└── Game                     — master loop, state machine, collision
```

**Game states:** `MENU → PLAY ↔ PAUSE → GAME OVER → PLAY`

---

## ⚡ Performance

- Runs at locked 60 FPS via `requestAnimationFrame`
- All rendering on a single HTML5 `<canvas>` element
- Dead entities purged each frame (no memory accumulation)
- Bullet–enemy collision exits early on first hit
- Wall collision uses direct tile lookup (O(1) per entity per axis)

---

## 📁 File Structure

```
boxhead/
├── index.html   — Canvas, HUD overlay, all screen states
├── style.css    — Dark arcade theme, neon green/red palette
└── script.js    — Complete game engine (~1,360 lines)
```

---

## 🔧 Customisation

Want to tweak the game? All tuning values are at the top of `script.js`:

```js
// Map size
const TILE  = 40;   // pixels per tile
const COLS  = 22;   // map columns
const ROWS  = 15;   // map rows

// Weapon stats — edit WDEFS array
{ dmg: 30, rate: 380, bspd: 10, spread: 0.02 ... }

// Enemy templates — edit ETYPES object
NORMAL: { hp: 80, spd: 1.20, dmg: 8, pts: 100 ... }

// Wave scaling — edit WaveManager._build()
const normals = Math.min(4 + w * 2, 18);
```

---

## 📜 License

MIT — free to use, modify, and distribute.

---

*Built with ❤️ and pure JavaScript. No libraries were harmed in the making of this game.*
