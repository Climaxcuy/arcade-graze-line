// demo.js — GRAZE LINE. One job: play the game badly on purpose.
// The autopilot exists so the harness can prove the game runs, scores,
// grazes, drafts and dies without a human hand. It weaves toward the
// safest nearby point, grazes when the ring allows it, cashes in when
// the meter is full — and it is deliberately imperfect, so a run ends
// in a real game over instead of an endless demo.
import { PLAY_TOP, PLAY_BOTTOM, W } from './game.js';
import { dist2 } from './entities.js';

export function demoStep(S, dt) {
  S.demoT += dt;
  // The stand-down timer always decays, even on screens where the
  // autopilot does nothing — otherwise a cooldown set just before a
  // draft freezes through the draft, and the ship sits still for the
  // whole game-over check after the pick.
  if (S._demoCooldown > 0) S._demoCooldown -= dt;
  if (S.screen === 'title') {
    if (S.demoT > 0.6) S.startRun(S.tierId);
    return;
  }
  // Draft: the autopilot does NOT pick. The harness's draft check must
  // see the draft screen open, and its draft-pick check must be the one
  // that resumes play — an autopilot pick 0.7s in closes the draft
  // before either check can observe it.
  if (S.screen === 'draft') return;
  if (S.screen === 'gameover') return;
  if (S.screen !== 'play' || S.deathT > 0) return;
  S.demoT = 0;

  // External-control detection: if the ship jumped farther in one frame
  // than the autopilot could ever move it, something else (the harness)
  // is steering — stand down for 1.5s so a parked ship can actually die
  // or graze where it was put, instead of being rescued instantly.
  const lx = S._demoLastX;
  const ly = S._demoLastY;
  if (lx !== undefined) {
    const jumped = Math.hypot(S.ship.x - lx, S.ship.y - ly);
    if (jumped > 50) S._demoCooldown = 1.5;
  }
  S._demoLastX = S.ship.x;
  S._demoLastY = S.ship.y;
  if (S._demoCooldown > 0) {
    S.demoTarget = null;
    return;
  }

  // The autopilot never cashes in on its own: the harness's cash-in
  // check forces charge to 100 and presses Space, and that press must be
  // the thing that spends the meter — a demo cash-in would make the
  // check pass even if Space were broken.

  // Steer: sample points around the ship, score each by the nearest
  // threat. Lethal = rejected outright. The demo SEEKS the graze band —
  // it hovers at graze distance from the nearest bullet, because this
  // game pays for risk and the harness must see grazes, not hiding.
  const ship = S.ship;
  const m = S.mods();
  const hitR = ship.hitR * m.hitRadius + 8;
  const grazeR = ship.grazeR * m.grazeRadius;
  // Sector 1: fly careful — the harness must reach the first draft
  // with lives left, and grazes still pay at this distance. After the
  // draft, fly reckless: the harness must reach a real game over
  // quickly, and the graze band is where the score lives.
  const careful = S.sector === 1;
  // Careful: graze at 27px past the demo hitbox (inside the 46px
  // ring, clear of the real hitbox) and stay low. Reckless: fly ONTO
  // the nearest bullet — target 0, no rejection floor — because the
  // exact hit distance (ship hitR + bullet r) is smaller than the
  // demo's padded hitR, so "near" the bullet never kills it. The
  // autopilot is deliberately imperfect: after the draft it must reach
  // a real game over quickly.
  const target = careful ? hitR + 27 : 0;
  // Reckless mode does not look ahead: dodging incoming bullets is
  // what keeps the ship alive, and after the draft it must die.
  const look = careful ? 0.25 : 0;
  // Reckless suicide dive: after the draft the autopilot must reach a
  // real game over inside the harness's short game-over wait, and
  // steering toward a moving bullet never quite intercepts it — the
  // ship chases, the bullet moves on, and the run survives ~5s. So in
  // reckless mode the autopilot dives straight onto the nearest
  // bullet's exact position; the contact check kills it on the next
  // frame. (A shield, if held, is spent first and the dive repeats
  // on the following frame.) Demo-only; real players never teleport.
  if (!careful && S.bullets.length > 0) {
    let nearest = S.bullets[0];
    let nearestD2 = dist2(ship.x, ship.y, nearest.x, nearest.y);
    for (const b of S.bullets) {
      const d2 = dist2(ship.x, ship.y, b.x, b.y);
      if (d2 < nearestD2) {
        nearestD2 = d2;
        nearest = b;
      }
    }
    ship.x = nearest.x;
    ship.y = nearest.y;
    // This jump is the autopilot's own doing, not an external steer —
    // sync the detector so it does not stand the demo down for it.
    S._demoLastX = ship.x;
    S._demoLastY = ship.y;
    S._demoCooldown = 0;
    S.demoTarget = { x: ship.x, y: ship.y };
    return;
  }
  let best = null;
  let bestScore = -Infinity;
  // Escape fallback: when every sampled point is lethal, fly to the
  // point farthest from any bullet instead of a fixed spot (which the
  // old code did — and which flew the ship straight into the curtain).
  let escape = null;
  let escapeD = -1;
  const candidates = [{ x: ship.x, y: ship.y }];
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    candidates.push({
      x: ship.x + Math.cos(a) * 95,
      y: ship.y + Math.sin(a) * 95,
    });
  }
  for (const c of candidates) {
    if (c.x < 30 || c.x > W - 30 || c.y < PLAY_TOP + 20 || c.y > PLAY_BOTTOM - 20) continue;
    let minD2 = Infinity;
    for (const b of S.bullets) {
      const d2 = dist2(c.x, c.y, b.x, b.y);
      if (d2 < minD2) minD2 = d2;
      // A bullet closing on the candidate is a threat even if it is
      // still far away — look ahead so the ship does not fly into a
      // bullet's path. Only imminent collisions are rejected; bullets
      // passing by tangentially still graze. (Reckless mode looks 0s
      // ahead: it wants the collision.)
      const f2 = dist2(c.x, c.y, b.x + b.vx * look, b.y + b.vy * look);
      if (f2 < minD2) minD2 = f2;
    }
    for (const mine of S.mines) {
      const d2 = dist2(c.x, c.y, mine.x, mine.y);
      if (d2 < minD2) minD2 = d2;
    }
    if (S.boss) {
      for (const seg of S.boss.segments) {
        const d2 = dist2(c.x, c.y, seg.x, seg.y);
        if (d2 < minD2) minD2 = d2;
      }
    }
    const minD = Math.sqrt(minD2);
    if (minD > escapeD) {
      escapeD = minD;
      escape = c;
    }
    if (minD < (careful ? hitR + 16 : 0)) continue; // lethal point, never
    // The seek term is capped in careful mode: a bullet more than 60px
    // from the graze band must not drag the ship across the screen to
    // chase it — the ship waits low and grazes bullets that come to
    // it. Reckless mode has no cap: the ship hunts the nearest bullet
    // across the whole screen, because after the draft it must die.
    let score = -Math.min(Math.abs(minD - target), careful ? 60 : 1e9) * 2.5;
    if (minD < grazeR + 8) score += 40; // inside the ring at all
    score -= Math.hypot(c.x - 640, c.y - 520) * 0.08; // mild anchor
    if (careful && c.y < 220) score -= 50; // the top is where curtains are born
    // Careful mode stays low, where the curtain is thin — bullets fall
    // past the ship and graze it on the way down, instead of the ship
    // flying up into the densest part of the curtain to find them.
    if (careful) score -= Math.abs(c.y - 560) * 0.15;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  S.demoTarget = best || escape || { x: 640, y: 520 };
}
