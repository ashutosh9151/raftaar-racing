/* ============================================================================
   RAFTAAR 3D — Racing line AI
   Seven rivals follow the pre-computed racing line, brake for upcoming corners
   using the track's corner-speed profile, overtake slower rivals and rubber-band
   gently to keep races close. Rivals never auto-dodge the player, so contact
   with the player is handled by real collision physics. Police units box the player in.
   Classic script (no modules). Works on plain rival objects (r.z, r.x, r.speed).
   ============================================================================ */
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function initRivals(rivals, opts) {
    opts = opts || {};
    const mode = opts.mode || 'quick';
    for (let i = 0; i < rivals.length; i++) {
      const r = rivals[i];
      r.aiSkill = r.isPolice ? 0.96 : 0.94 + ((i * 37) % 11) * 0.008;
      r.aiMaxSpeed = r.isPolice ? 300 : 258 + i * 7;
      r.baseSpeed = r.aiMaxSpeed;
      r.laneBias = (((i * 29) % 7) - 3) * 0.028;
      r.targetX = r.x;
      r.overtakeX = 0;
      r.overtakeT = 0;
      r.aiAccel = 52 + (i % 4) * 5;
      if (!r.speed || r.speed < 60) r.speed = 200 + i * 6;
    }
    return rivals;
  }

  // ctx: { playerZ, playerX, playerSpeed, mode, time }
  function update(rivals, race, info, dt, ctx) {
    if (!info || !rivals || !rivals.length || dt <= 0) return;
    const N = info.N, L = info.length, ds = L / N;
    const line = info.line, corner = info.cornerSpeed;
    const mode = ctx.mode || race.mode || 'quick';
    const pz = race.z, px = race.x, pt = ctx.time != null ? ctx.time : (race.timeElapsed || 0);
    // look-ahead offsets (in samples) for braking: ~22 m, 50 m, 85 m, 120 m
    const ahead = [Math.round(22 / ds), Math.round(50 / ds), Math.round(85 / ds), Math.round(120 / ds)];

    for (let i = 0; i < rivals.length; i++) {
      const r = rivals[i];
      if (r.aiMaxSpeed == null) initRivals([r], { mode });
      const s = ((r.z % L) + L) % L;
      const idx = Math.floor((s / L) * N) % N;

      // --- corner speed limit from the current + upcoming corner profile ---
      let limit = corner[idx];
      for (let k = 0; k < ahead.length; k++) {
        const j = (idx + ahead[k]) % N;
        const far = corner[j] * (1 + 0.012 * k);
        if (far < limit) limit = far;
      }
      limit *= r.aiSkill;

      let targetSpeed;
      if (r.isPolice && mode === 'police') {
        // interceptor behaviour: stay close to the player and box them in
        const offset = (r.id % 2 === 0) ? 6 + (r.id % 3) * 3 : -7;
        const want = 282 + (r.id % 3) * 9;
        targetSpeed = r.z > pz + 16 ? 248 : want;
        if (r.z < pz + offset) targetSpeed = 305;
        targetSpeed = Math.min(targetSpeed, limit * 1.12);
      } else {
        const rb = 1 + clamp((pz - r.z) * 0.00042, -0.035, 0.06);
        targetSpeed = Math.min(r.aiMaxSpeed * rb, limit * rb);
        if (mode === 'timetrial') targetSpeed *= 0.96;
      }

      // --- racing line target ---
      let targetX;
      if (r.isPolice && mode === 'police') {
        targetX = clamp(px + ((r.id % 2 === 0) ? 0.34 : -0.34) + Math.sin(pt * 1.6 + r.id) * 0.08, -0.8, 0.8);
      } else {
        const lineVal = line[idx] * (0.86 + r.aiSkill * 0.14);
        targetX = lineVal + r.laneBias + 0.04 * Math.sin(pt * 0.8 + r.id * 1.9);
      }

      // --- traffic: overtake slower cars, avoid contact ---
      let blockedBySpeed = Infinity;
      let overtakeTrigger = false;
      const consider = (oz, ox, ospeed, isPlayer) => {
        const gap = oz - r.z;
        if (gap < -7 || gap > 24) return;
        const dx = ox - r.x;
        if (gap > 0.5 && gap < 18 && Math.abs(dx) < 0.24) {
          // car directly ahead on our line → pick the free side
          let side = ox >= 0.02 ? -1 : 1;
          let cand = side * 0.68;
          if (Math.abs(ox - cand) < 0.28) cand = -side * 0.68;
          r.overtakeX = clamp(cand, -0.78, 0.78);
          r.overtakeT = 1.2;
          overtakeTrigger = true;
          if (gap < 8 && Math.abs(dx) < 0.17) {
            const lim = Math.max(130, ospeed * 0.965);
            if (lim < blockedBySpeed) blockedBySpeed = lim;
          }
        }
        if (Math.abs(gap) < 5.6 && Math.abs(dx) < 0.22) {
          // side-by-side: drift apart so cars don't interlock
          targetX = r.x >= ox ? ox + 0.3 : ox - 0.3;
        }
      };
      for (let j = 0; j < rivals.length; j++) {
        if (j === i) continue;
        const o = rivals[j];
        consider(o.z, o.x, o.speed, false);
      }
      // NOTE: rivals intentionally do NOT consider the player here — no auto-dodge and
      // no phantom slowdown. If the player steers into a rival, race.js resolves the hit.
      // (Police mode already targets the player's lane above to box them in.)
      if (r.overtakeT > 0) {
        r.overtakeT -= dt;
        const w = clamp(r.overtakeT / 1.2, 0, 1);
        targetX = targetX * (1 - w) + r.overtakeX * w;
      }
      if (blockedBySpeed < targetSpeed) targetSpeed = blockedBySpeed;
      targetX = clamp(targetX, -0.78, 0.78);

      // --- lateral steering toward target ---
      const rate = (0.55 + r.speed / 420) * (r.overtakeT > 0 ? 1.25 : 1);
      const dX = targetX - r.x;
      r.x += clamp(dX, -rate * dt, rate * dt);
      r.x = clamp(r.x, -0.82, 0.82);

      // --- longitudinal speed with accel / braking limits ---
      if (r.speed < targetSpeed) {
        r.speed = Math.min(targetSpeed, r.speed + (r.aiAccel || 55) * dt);
      } else {
        r.speed = Math.max(targetSpeed, r.speed - 175 * dt);
      }
      r.speed = clamp(r.speed, 0, 340);

      // --- advance along the spline (same units as the original game) ---
      r.z += r.speed * 0.42 * dt;

      if (overtakeTrigger) r.overtaking = true;
      else if (r.overtakeT <= 0) r.overtaking = false;
    }
  }

  window.RT_AI = { initRivals, update };
})();
