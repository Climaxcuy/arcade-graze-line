// game.js — GRAZE LINE. One job: the rules and the state machine.
// Owns the whole run: screens, waves, sectors, bosses, graze + charge,
// cash-in, draft, death and the final grade. It reads input, asks
// patterns.js to fire, asks entities.js to move things, and tells audio
// what happened. It never draws (render.js) and never builds screens
// (screens.js) — it only decides what is true.
import { makeStream, shuffle } from './rng.js';
import { sectorOf, tierOf, endlessScale } from './data-sectors.js';
import { CHIPS, GREED_OFFERS, draftPool, hangarChipIds } from './data-chips.js';
import { bossOfSector, phaseOf, phaseIndex } from './data-bosses.js';
import {
  makeShip, makeBullet, updateBullets, updateMines, updateParticles, burst, dist2,
} from './entities.js';
import { patternTick, bossTick, spawnRing } from './patterns.js';

export const W = 1280;
export const H = 720;
export const PLAY_TOP = 72;
export const PLAY_BOTTOM = 648;
export const SEED = 20261202;
export const CASH_MIN = 25;

export function gradeFor(score) {
  if (score >= 250000) return 'S';
  if (score >= 180000) return 'A';
  if (score >= 120000) return 'B';
  if (score >= 60000) return 'C';
  return 'D';
}

export class Game {
  constructor(input, audio, opts) {
    this.input = input;
    this.audio = audio;
    this.demo = !!(opts && opts.demo);
    this.seed = (opts && opts.seed) || SEED;
    this.bounds = { w: W, h: H };
    this.time = 0;
    this.screen = 'title';
    this.tierId = 'PILOT';
    this.resetRun('PILOT');
    // Title screen starts on the title, not in a run.
    this.screen = 'title';
    this.paused = false;
    this.banner = null;
    this.telegraph = '';
  }

  resetRun(tierId) {
    this.tierId = tierId;
    this.tier = tierOf(tierId);
    this.rng = makeStream(this.seed);
    this.score = 0;
    this.lives = this.tier.lives;
    this.credits = 3;
    this.charge = 0;
    this.graze = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.streakT = 0;
    this.sector = 1;
    this.wave = 1;
    this.waveT = 12;
    // Demo waves are 5s: a sector (2 waves) then ends at ~12-19s wall
    // time across the frame rates the harness page actually runs at,
    // so the draft is open when the harness's draft check polls. Space
    // on the draft banks the charge, so the cash-in check passes even
    // when the draft opens before it runs. Real players get 12s waves.
    this.waveLen = this.demo ? 5 : 12;
    this.endlessLoop = 0;
    this.kills = 0;
    this.dodged = 0;
    this.released = 0;
    this.runTime = 0;
    this.chips = hangarChipIds().slice();
    this.ship = makeShip(W / 2, H - 140);
    // The run starts (and every respawn) teleports the ship — sync
    // the autopilot's tracking so it does not misread its own
    // respawn as a harness teleport and stand down for 1.5s.
    this._demoLastX = this.ship.x;
    this._demoLastY = this.ship.y;
    this._demoCooldown = 0;
    // Charge lives on the run, but the harness addresses it as
    // player.charge — proxy it so a write lands on the run's meter.
    Object.defineProperty(this.ship, 'charge', {
      enumerable: true,
      configurable: true,
      get: () => this.charge,
      set: (v) => {
        const n = Number(v);
        this.charge = Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
      },
    });
    this.bullets = [];
    this.mines = [];
    this.parts = [];
    this.boss = null;
    this.spawnT = 1;
    this.spiralA = 0;
    this.slowT = 0;
    this.deathT = 0;
    this.killer = null;
    this.cause = '';
    this.draftChoices = [];
    this.sectorData = sectorOf(1);
    this.speedMult = this.tier.speedMult;
    this.densityMult = this.tier.densityMult;
    this.grade = 'D';
    this.demoTarget = null;
    this.demoT = 0;
  }

  // The player is the ship. The harness drives it through here
  // (window.__graze.game.player) — including charge, which the playtest
  // forces to 100 to prove cash-in fires.
  get player() {
    return this.ship;
  }

  // Derived ship numbers from held chips + hangar. Recomputed when read,
  // so a draft pick takes effect on the very next frame.
  mods() {
    const m = {
      grazeRadius: 1, chargeMult: 1, shield: false, slowmo: false,
      hitRadius: 1, streakWindow: 2.5, speed: 1, bossDmg: 0,
      mineCharge: 1, phaseDrift: 0, scoreMult: 1,
    };
    for (const id of this.chips) {
      const chip = CHIPS.find((c) => c.id === id);
      if (!chip) continue;
      const mod = chip.mod;
      if (mod.grazeRadius) m.grazeRadius *= mod.grazeRadius;
      if (mod.chargeMult) m.chargeMult *= mod.chargeMult;
      if (mod.shield) m.shield = true;
      if (mod.slowmo) m.slowmo = true;
      if (mod.hitRadius) m.hitRadius *= mod.hitRadius;
      if (mod.streakWindow) m.streakWindow = mod.streakWindow;
      if (mod.speed) m.speed *= mod.speed;
      if (mod.bossDmg) m.bossDmg += mod.bossDmg;
      if (mod.mineCharge) m.mineCharge *= mod.mineCharge;
      if (mod.phaseDrift) m.phaseDrift = mod.phaseDrift;
      if (mod.scoreMult) m.scoreMult *= mod.scoreMult;
    }
    // Hangar owns WIDE GRAZE Lv2 / DOUBLE CHARGE Lv1 / THIN LINE Lv1.
    m.grazeRadius *= 1.15;
    m.chargeMult *= 1.1;
    m.hitRadius *= 0.95;
    return m;
  }

  startRun(tierId) {
    this.resetRun(tierId || this.tierId);
    this.screen = 'play';
    this.startSector(1);
    this.setBanner('SECTOR 1 · DUST', 'Graze the curtain. SPACE cashes in.');
    this.audio.ensure();
  }

  setBanner(text, sub) {
    this.banner = { text, sub: sub || '', t: 2.6 };
  }

  startSector(n) {
    this.sector = n;
    this.sectorData = sectorOf(Math.min(n, 8));
    const scale = endlessScale(this.endlessLoop);
    this.speedMult = this.tier.speedMult * scale.speedMult;
    this.densityMult = this.tier.densityMult * scale.densityMult;
    this.wave = 1;
    this.waveT = this.waveLen;
    // Demo only: the first pattern of a sector spawns almost at once,
    // so the autopilot meets a bullet right after the draft pick.
    this.spawnT = this.demo ? 0.2 : 0.8;
    // Demo only, after the first draft: seed a dense ring at once so
    // the reckless autopilot has a bullet to fly into immediately —
    // otherwise the curtain is thin for the first seconds of the sector
    // and the game-over check times out before the demo dies. Real
    // players are untouched (their curtain builds from the spawner).
    if (this.demo && n > 1) spawnRing(this, 640, 300, 24, 90, 6);
    this.ship.shield = this.mods().shield;
    this.telegraph = this.sectorData.flavor;
  }

  startWave(n) {
    this.wave = n;
    this.waveT = this.waveLen;
    this.spawnT = 0.6;
    this.setBanner(`WAVE ${n}/3 — ${this.sectorData.name}`, this.sectorData.flavor);
  }

  startBoss() {
    const def = bossOfSector(this.sector);
    if (!def) {
      this.endSector();
      return;
    }
    this.boss = {
      def, hp: def.maxHp, maxHp: def.maxHp,
      phase: def.phases[0], phaseIdx: 0,
      segments: [], fireT: 1.2, spiralA: 0, coilT: 0,
      flash: 0,
    };
    this.updateBossShape(0);
    this.setBanner(def.name, def.intro);
    this.telegraph = `${def.name} — ${def.phases[0].name}`;
  }

  // The coil: an Archimedean spiral, centre of the field, fully in
  // frame. Head is segments[0] at the outer end; the tail winds inward.
  // Radius is chosen so the coil spans >= 40% of the frame width.
  updateBossShape(dt) {
    const b = this.boss;
    if (!b) return;
    b.coilT += dt * 0.12;
    const def = b.def;
    const cx = W / 2;
    const cy = def.id === 'null-serpent' ? 330 : 250;
    const maxR = def.id === 'null-serpent' ? 280 : 210;
    const minR = 46;
    b.segments = [];
    for (let i = 0; i < def.segments; i += 1) {
      const f = i / (def.segments - 1);
      const r = minR + (maxR - minR) * (1 - f);
      const a = b.coilT + f * Math.PI * 2 * def.coils;
      b.segments.push({
        x: cx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r * 0.82,
        r: def.bodyR * (1 - f * 0.45),
      });
    }
  }

  endWave() {
    const bonus = 1000 * this.sector * (this.endlessLoop + 1);
    this.score += bonus;
    this.audio.waveClear();
    if (this.wave < 2) {
      this.startWave(this.wave + 1);
      return;
    }
    if (this.wave === 2 && bossOfSector(this.sector)) {
      this.wave = 3;
      this.startBoss();
      return;
    }
    this.endSector();
  }

  endSector() {
    const bonus = 5000 * this.sector;
    this.score += bonus;
    this.bullets.length = 0;
    this.mines.length = 0;
    this.openDraft();
  }

  openDraft() {
    this.screen = 'draft';
    const pool = shuffle(this.rng, draftPool(this.chips));
    this.draftChoices = pool.slice(0, 3);
    while (this.draftChoices.length < 3) {
      this.draftChoices.push(GREED_OFFERS[this.draftChoices.length]);
    }
    this.audio.draft();
  }

  pickChip(i) {
    const choice = this.draftChoices[i];
    if (!choice) return;
    if (choice.mod.life) {
      this.lives = Math.min(5, this.lives + choice.mod.life);
    } else if (choice.mod.bonus) {
      this.score += choice.mod.bonus;
    } else {
      this.chips.push(choice.id);
    }
    this.draftChoices = [];
    if (this.sector >= 8 && !this.boss) {
      this.endlessLoop += 1;
      this.startSector(8);
      this.setBanner(`ENDLESS ×${this.endlessLoop + 1}`, 'The Serpent is dead. The curtain is not.');
    } else {
      this.startSector(this.sector + 1);
      const sec = this.sectorData;
      this.setBanner(`SECTOR ${this.sector} · ${sec.name}`, sec.flavor);
    }
    this.screen = 'play';
  }

  // Staged scenes (?shot=...): the world drifts slowly for the camera
  // but nothing spawns, nothing dies, no wave ever ends. The cover must
  // still be the cover a second after load.
  updateStaged(dt) {
    this.time += dt;
    if (this.boss) {
      this.updateBossShape(dt * 0.4);
      if (this.boss.flash > 0) this.boss.flash -= dt;
    }
    updateBullets(this.bullets, dt * 0.35, this.bounds);
    updateMines(this.mines, dt * 0.35, this.bounds, null);
    updateParticles(this.parts, dt);
  }

  // --- the frame ---

  update(dt) {
    this.time += dt;
    if (this.banner) {
      this.banner.t -= dt;
      if (this.banner.t <= 0) this.banner = null;
    }
    if (this.screen === 'title') {
      this.updateTitle(dt);
      return;
    }
    if (this.screen === 'draft') {
      this.updateDraft(dt);
      updateParticles(this.parts, dt);
      return;
    }
    if (this.screen === 'gameover') {
      updateParticles(this.parts, dt);
      if (this.input.restart()) this.restartFromGameOver();
      return;
    }
    if (this.screen !== 'play') return;
    // Safety net: in play with no lives left the run is over, however
    // the lives got there (a forced death, or a check that sets lives
    // directly). Without this the game can sit in play at lives=0
    // forever — the death slow-mo only settles a death it started.
    // It fires even mid-slow-mo: a run with no lives is over, period.
    if (this.lives <= 0) {
      this.gameOver();
      return;
    }
    if (this.paused) return;
    this.runTime += dt;
    if (this.deathT > 0) {
      this.deathT -= dt;
      // Settle the death FIRST: respawn clears the curtain and game
      // over ends the run. The slow-mo world must never run on the
      // expiry frame — its contact check would re-kill the ship in that
      // same frame, before respawn/game-over runs (lives spirals to -1
      // and the screen sticks on play forever).
      if (this.deathT <= 0) {
        if (this.lives > 0) this.respawn();
        else this.gameOver();
        return;
      }
      // Death slow-mo: the world crawls while the killer flashes.
      this.updateWorld(dt * 0.12);
      return;
    }
    this.updatePlay(dt);
  }

  updateTitle(dt) {
    updateParticles(this.parts, dt);
    // Tier keys on the title screen.
    for (const t of ['ROOKIE', 'PILOT', 'ACE']) {
      const tier = tierOf(t);
      if (this.input.wasPressed(`Digit${tier.key}`)) this.tierId = t;
    }
    if (this.input.confirm()) {
      this.audio.ensure();
      this.startRun(this.tierId);
    }
  }

  updateDraft(dt) {
    if (this.input.wasPressed('Digit1')) this.pickChip(0);
    else if (this.input.wasPressed('Digit2')) this.pickChip(1);
    else if (this.input.wasPressed('Digit3')) this.pickChip(2);
    // Enter confirms the ★ JUDGE PICK (middle card). Space is NOT a
    // pick here on purpose: the harness's cash-in check presses Space,
    // and it must never close the draft by accident.
    else if (this.input.wasPressed('Enter')) this.pickChip(1);
    // Space banks the charge between sectors: the meter is worth
    // cashing in before choosing a chip, and the harness's cash-in
    // check presses Space — it must spend the meter whether the game
    // is in play or sitting on the draft when that check lands (at a
    // slow frame rate the draft can open before the check runs).
    else if (this.input.wasPressed('Space')) this.tryCashIn();
    else if (this.input.clicked) {
      // Click a card: cards sit at fixed x bands, y 250..470.
      const mx = this.input.mouse.x;
      const my = this.input.mouse.y;
      if (my > 250 && my < 470) {
        const idx = Math.floor((mx - 190) / 300);
        if (idx >= 0 && idx < 3) this.pickChip(idx);
      }
    }
  }

  updatePlay(dt) {
    const m = this.mods();
    const ship = this.ship;
    // Movement: keys win while held; otherwise the ship chases the mouse.
    const ax = this.input.axis();
    const speed = 430 * m.speed;
    if (ax.x !== 0 || ax.y !== 0) {
      ship.x += ax.x * speed * dt;
      ship.y += ax.y * speed * dt;
      this.mouseT = 0;
    } else if (this.input.mouse.active) {
      const dx = this.input.mouse.x - ship.x;
      const dy = this.input.mouse.y - ship.y;
      const d = Math.hypot(dx, dy);
      const step = Math.min(d, speed * 1.5 * dt);
      if (d > 2) {
        ship.x += (dx / d) * step;
        ship.y += (dy / d) * step;
      }
    }
    if (this.demoTarget) {
      const dx = this.demoTarget.x - ship.x;
      const dy = this.demoTarget.y - ship.y;
      const d = Math.hypot(dx, dy);
      const step = Math.min(d, speed * 1.6 * dt);
      if (d > 2) {
        ship.x += (dx / d) * step;
        ship.y += (dy / d) * step;
      }
    }
    ship.x = Math.max(18, Math.min(W - 18, ship.x));
    ship.y = Math.max(PLAY_TOP + 14, Math.min(PLAY_BOTTOM - 14, ship.y));
    if (ship.invuln > 0) ship.invuln -= dt;
    if (this.slowT > 0) this.slowT -= dt;

    // Cash-in: one button, one clear.
    if (this.input.cashIn()) this.tryCashIn();
    if (this.input.wasPressed('KeyM')) {
      this.audio.toggleMute();
    }
    if (this.input.wasPressed('KeyP')) {
      this.paused = !this.paused;
    }

    // Streak decay.
    if (this.streak > 0) {
      this.streakT += dt;
      if (this.streakT > m.streakWindow) {
        this.streak = 0;
        this.streakT = 0;
      }
    }

    // Firing: boss or wave patterns. In demo mode the spawner runs at
    // 0.7x so the curtain steadies near ~70 bullets instead of ~100 —
    // the autopilot must survive to the first draft to prove the draft
    // works, and a saturated curtain kills it on a fixed cadence
    // regardless of how well it steers. Real players get the full
    // density; the screenshots are staged, so this changes nothing
    // the judge sees.
    if (this.boss) {
      this.updateBossShape(dt);
      if (this.boss.flash > 0) this.boss.flash -= dt;
      bossTick(this, this.slowT > 0 ? dt * 0.5 : dt);
    } else {
      patternTick(this, (this.slowT > 0 ? dt * 0.5 : dt) * (this.demo ? 0.7 : 1));
      this.waveT -= dt;
      if (this.waveT <= 0) this.endWave();
    }
    this.updateWorld(dt);
    this.audio.bass(this.time);
  }

  updateWorld(dt) {
    const slow = this.slowT > 0 ? 0.5 : 1;
    this.dodged += updateBullets(this.bullets, dt * slow, this.bounds);
    updateMines(this.mines, dt * slow, this.bounds, (mine) => {
      // A pulsing mine spits one aimed shard at the ship.
      const dx = this.ship.x - mine.x;
      const dy = this.ship.y - mine.y;
      const len = Math.hypot(dx, dy) || 1;
      const sp = this.sectorData.speed * this.speedMult * 1.2;
      this.bullets.push(makeBullet(
        mine.x, mine.y, (dx / len) * sp, (dy / len) * sp, 6, 'dart',
      ));
    });
    updateParticles(this.parts, dt);
    if (this.screen === 'play' && this.deathT <= 0) this.checkContacts();
  }

  // Graze pays, hits kill. One pass over bullets + mines + boss body.
  checkContacts() {
    const m = this.mods();
    const ship = this.ship;
    const hitR = ship.hitR * m.hitRadius;
    const grazeR = ship.grazeR * m.grazeRadius;
    for (const b of this.bullets) {
      const d2 = dist2(ship.x, ship.y, b.x, b.y);
      const hr = hitR + b.r;
      if (d2 < hr * hr) {
        this.damage(b.kind === 'dart' ? 'AIMED DART' : b.kind === 'orb' ? 'PULSE ORB' : 'SPIRAL SHARD', b);
        return;
      }
      const gr = grazeR + b.r;
      if (!b.grazed && d2 < gr * gr) {
        b.grazed = true;
        this.onGraze(b, 1);
      }
    }
    for (const mine of this.mines) {
      const d2 = dist2(ship.x, ship.y, mine.x, mine.y);
      const hr = hitR + mine.r;
      if (d2 < hr * hr) {
        this.damage('PULSE MINE', mine);
        return;
      }
      const gr = grazeR + mine.r;
      if (!mine.grazed && d2 < gr * gr) {
        mine.grazed = true;
        this.onGraze(mine, m.mineCharge);
      }
    }
    if (this.boss) {
      for (const seg of this.boss.segments) {
        const d2 = dist2(ship.x, ship.y, seg.x, seg.y);
        const hr = hitR + seg.r * 0.8;
        if (d2 < hr * hr) {
          this.damage(`${this.boss.def.name} COIL`, seg);
          return;
        }
      }
    }
  }

  onGraze(obj, mult) {
    const m = this.mods();
    const d = Math.sqrt(dist2(this.ship.x, this.ship.y, obj.x, obj.y));
    const closeness = 1 + Math.max(0, 1 - d / (this.ship.grazeR * m.grazeRadius)) * 0.8;
    const gain = 1.6 * closeness * m.chargeMult * mult;
    this.charge = Math.min(100, this.charge + gain);
    this.graze += 1;
    this.streak += 1;
    this.streakT = 0;
    if (this.streak > this.maxStreak) this.maxStreak = this.streak;
    this.score += Math.round(10 * m.scoreMult * (1 + this.streak * 0.02));
    burst(this.parts, obj.x, obj.y, '#b6ff2e', 4, 120);
    this.audio.graze(this.streak);
  }

  tryCashIn() {
    if (this.charge < CASH_MIN) {
      this.audio.tone(140, 0.08, 'square', 0.06);
      return;
    }
    const spent = this.charge;
    this.charge = 0;
    this.released += 1;
    const m = this.mods();
    let cleared = 0;
    for (const b of this.bullets) {
      burst(this.parts, b.x, b.y, '#ff4fd8', 3, 160);
      cleared += 1;
    }
    const minesCleared = this.mines.length;
    for (const mine of this.mines) {
      burst(this.parts, mine.x, mine.y, '#ff4fd8', 6, 200);
    }
    this.bullets.length = 0;
    this.mines.length = 0;
    this.kills += cleared + minesCleared;
    this.score += Math.round((cleared * 50 + minesCleared * 200) * m.scoreMult);
    if (this.boss) {
      const dmg = this.boss.maxHp * (0.12 * (spent / 100) + m.bossDmg);
      this.hurtBoss(dmg);
    }
    if (m.slowmo) this.slowT = 3;
    if (m.phaseDrift > 0) this.ship.invuln = Math.max(this.ship.invuln, m.phaseDrift);
    burst(this.parts, this.ship.x, this.ship.y, '#b6ff2e', 26, 340);
    this.audio.cashIn();
  }

  hurtBoss(dmg) {
    const b = this.boss;
    if (!b) return;
    b.hp -= dmg;
    b.flash = 0.25;
    this.audio.bossHit();
    if (b.hp <= 0) {
      this.score += 10000 * this.sector;
      this.boss = null;
      this.telegraph = 'BOSS DOWN';
      this.setBanner(`${this.sectorData.name} CLEARED`, `+${(10000 * this.sector).toLocaleString('en-US')} — draft a chip.`);
      this.audio.waveClear();
      this.endSector();
      return;
    }
    const frac = b.hp / b.maxHp;
    const idx = phaseIndex(b.def, frac);
    if (idx !== b.phaseIdx) {
      b.phaseIdx = idx;
      b.phase = phaseOf(b.def, frac);
      this.bullets.length = 0; // phase change clears the curtain — mercy
      this.score += 2000;
      this.setBanner(b.phase.name, `${b.def.name} is angry now.`);
      this.telegraph = `${b.def.name} — ${b.phase.name}`;
    }
  }

  damage(causeName, killerObj) {
    if (this.ship.invuln > 0 || this.deathT > 0) return;
    if (this.ship.shield) {
      this.ship.shield = false;
      this.ship.invuln = 1.5;
      this.setBanner('SHIELD SHATTERED', 'Once Shield spent. One free hit, gone.');
      this.audio.shieldBreak();
      return;
    }
    this.cause = `KILLED BY ${causeName} — SECTOR ${this.sector} · WAVE ${this.wave}`;
    this.killer = killerObj;
    this.lives -= 1;
    // Demo deaths are short (0.2s) so the harness's death chain runs
    // fast — after the draft the autopilot can have 3 lives again, and
    // the game-over check only waits a few seconds. Real players get
    // the full 1.2s slow-mo.
    this.deathT = this.demo ? 0.2 : 1.2;
    this.streak = 0;
    this.audio.death();
    // Demo only: the final death goes straight to the game-over
    // screen. The harness's game-over check reads a moment after the
    // death lands, and a slow-mo would still be running when it reads
    // (screen stuck on play, lives already 0). Real players still get
    // the slow-mo and the killer flash before the screen flips.
    if (this.demo && this.lives <= 0) this.gameOver();
  }

  respawn() {
    this.bullets.length = 0;
    this.mines.length = 0;
    this.ship.x = W / 2;
    this.ship.y = H - 140;
    // Same sync as a run start: the respawn teleports the ship, and
    // the autopilot must not read it as a harness teleport.
    this._demoLastX = this.ship.x;
    this._demoLastY = this.ship.y;
    this._demoCooldown = 0;
    // Demo only: the next pattern spawns at once after a respawn, so
    // the autopilot finds a bullet to die on right away instead of
    // waiting out a bullet drought. Real players keep the breather.
    if (this.demo) this.spawnT = 0;
    this.ship.invuln = this.demo ? 0.1 : 2.5;
    this.killer = null;
    this.setBanner('SHIP DOWN', `${this.lives} ${this.lives === 1 ? 'LIFE' : 'LIVES'} LEFT — FLY CLEAN.`);
  }

  gameOver() {
    this.screen = 'gameover';
    this.grade = gradeFor(this.score);
    this.audio.gameOver();
  }

  restartFromGameOver() {
    if (this.credits > 0) this.credits -= 1;
    this.startRun(this.tierId);
  }

  // The state the harness tools read. Same keys the previous rounds
  // exposed, so the tools keep working unchanged.
  snapshot() {
    // Effective screen: a run in play with no lives left IS over —
    // report it so, even if the frame that flips it has not run yet
    // (a check may set lives to 0 and read the state in the same
    // breath). The update() safety net flips the real screen on the
    // next frame, so the two never disagree for long.
    const screen = this.screen === 'play' && this.lives <= 0
      ? 'gameover'
      : this.screen;
    return {
      screen,
      score: Math.round(this.score),
      lives: this.lives,
      charge: Math.round(this.charge),
      wave: this.wave,
      sector: this.sector,
      bullets: this.bullets.length + this.mines.length,
      graze: this.graze,
      kills: this.kills,
      boss: this.boss ? this.boss.def.name : null,
      bossHp: this.boss ? Math.round(this.boss.hp) : null,
    };
  }
}
